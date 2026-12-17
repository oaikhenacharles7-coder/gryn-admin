// Cached module imports. A slow download must never replace a newer route.
const loaders = {
  workflow: () => import('./workflow-desk.mjs'),
  tools: () => import('./workspace-tool-dialog.mjs'),
  email: () => import('./staff-email.mjs'),
  social: () => import('./social-workspace.mjs'),
  enquiries: () => import('./school-enquiries.mjs'),
  'study-cost': () => import('./study-cost.mjs'),
  security: () => import('./security-panel.mjs'),
  summaries: () => import('./module-lists.mjs'),
  emailSetup: () => import('./email-setup.mjs'),
  socialSetup: () => import('./social-setup.mjs'),
  coridr: () => import('./coridr.mjs'),
  quarterly: () => import('./quarterly-commission.mjs'),
};
const loaded = new Map(),
  attempts = new Map();
const assets = typeof __GRYN_CHUNKS__ === 'undefined' ? {} : __GRYN_CHUNKS__;
// Warm only a selected menu's public module. Mounting still requires navigation.
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('pointerdown', event => {
    const key=event.target.closest?.('#nav [data-route]')?.dataset.route;
    if(event.button===0 && ['email','social','enquiries','study-cost'].includes(key) && assets[key])
      feature(key).catch(()=>{});
  }, {passive:true});
}
export function feature(key) {
  if (!loaded.has(key)) {
    const count = attempts.get(key) || 0;
    const load = count && assets[key] ? import(assets[key] + '?retry=' + count) : loaders[key]();
    const task = load.catch(() => {
      attempts.set(key, count + 1);
      loaded.delete(key);
      throw Error('Could not load this tool. Check your connection and try again.');
    });
    loaded.set(key, task);
  }
  return loaded.get(key);
}
const titles = { email: 'Mail', social: 'Social accounts', enquiries: 'School search', 'study-cost': 'Study Cost Estimator' };
export function placeholder(key) {
  return (
    '<section class="panel" data-feature="' + key + '"><p role="status">Loading ' + titles[key] + '…</p></section>'
  );
}
export async function mountPage(slot, position, attach) {
  const key = slot.dataset.feature;
  let root;
  try {
    const mod = await feature(key).catch(async error=>{
      if (!slot.isConnected || !assets[key] || navigator.onLine===false) throw error;
      await new Promise(resolve=>setTimeout(resolve,350));
      if (!slot.isConnected) throw error;
      return feature(key);
    });
    if (!slot.isConnected) return;
    const page = { email: mod.emailPage, enquiries: mod.enquiriesPage, social: mod.socialPage, 'study-cost': mod.studyCostPage }[key];
    const template = document.createElement('template');
    template.innerHTML = page();
    root = template.content.firstElementChild;
    slot.replaceWith(root);
    if (key === 'email') {
      position(root);
      await mod.mountEmail(root, attach);
    } else if (key === 'enquiries') {
      await mod.mountEnquiries(root, { apiRoot: '/api/gryn' });
    } else if (key === 'study-cost') {
      mod.mountStudyCost(root, { apiRoot: '/api/gryn' });
    } else await mod.mountSocial(root);
  } catch (error) {
    if (root?.isConnected) {
      if (key === 'email') position(null);
      root.replaceWith(slot);
    }
    if (!slot.isConnected) return;
    slot.querySelector('p').textContent = error.message;
    const retry = document.createElement('button');
    retry.className = 'secondary';
    retry.textContent = 'Retry loading';
    retry.onclick = () => {
      retry.remove();
      mountPage(slot, position, attach);
    };
    slot.append(retry);
  }
}
