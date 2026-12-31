// Browser-only preferences. No CRM mutations, extra requests or shared account state.
export function createDashboardViewState(root, viewport = window) {
  const preferences = new Map();
  let renderedAccount = null;
  const sections = () => [...root.querySelectorAll('details[data-dashboard-section]')];
  const storageKey = account => 'gryn.dashboard.sections.v1:' + account;
  function accountState(account) {
    if (!preferences.has(account)) {
      let entries = [];
      try {
        const saved = JSON.parse(viewport.localStorage.getItem(storageKey(account)) || '[]');
        if (Array.isArray(saved)) entries = saved.filter(x => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'boolean');
      } catch { /* Storage can be disabled; keep the in-tab preference. */ }
      preferences.set(account, new Map(entries));
    }
    return preferences.get(account);
  }
  function remember(account) {
    const prefs = accountState(account);
    let changed = false;
    for (const section of sections()) {
      const key = section.dataset.dashboardSection;
      if (prefs.get(key) !== section.open) {
        prefs.set(key, section.open);
        changed = true;
      }
    }
    if (changed) {
      try { viewport.localStorage.setItem(storageKey(account), JSON.stringify([...prefs])); } catch {}
    }
  }
  root.addEventListener('toggle', event => {
    if (renderedAccount !== null && event.target.matches?.('details[data-dashboard-section]') && root.contains(event.target)) {
      remember(renderedAccount);
    }
  }, true);
  return {
    beforeRender(account, route) {
      if (renderedAccount === null) return null;
      remember(renderedAccount);
      if (route !== 'dashboard' || account !== renderedAccount) return null;
      const focused = sections().find(section => section.querySelector(':scope > summary') === root.ownerDocument.activeElement);
      return { x: viewport.scrollX, y: viewport.scrollY, focused: focused?.dataset.dashboardSection };
    },
    afterRender(account, route, snapshot) {
      renderedAccount = route === 'dashboard' && sections().length ? account : null;
      if (renderedAccount === null) return;
      const prefs = accountState(account);
      for (const section of sections()) {
        const key = section.dataset.dashboardSection;
        if (prefs.has(key)) section.open = prefs.get(key);
        if (snapshot?.focused === key) section.querySelector(':scope > summary')?.focus({preventScroll:true});
      }
      if (snapshot) viewport.scrollTo({left:snapshot.x,top:snapshot.y,behavior:'instant'});
    }
  };
}
