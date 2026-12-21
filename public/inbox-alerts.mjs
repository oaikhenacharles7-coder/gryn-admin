// Track only IMAP identifiers. Never cache headers or message text.
export function advance(previous, page) {
  if (page.folder !== 'inbox' || !Array.isArray(page.messages) || !page.uidValidity)
    throw Error('Invalid mailbox snapshot');
  const validity = String(page.uidValidity);
  const same = previous?.validity === validity;
  const floor = same ? previous.high : 0;
  const pending = new Set(same ? previous.pending : []);
  let high = floor;
  for (const m of page.messages) {
    const id = Number(m.uid);
    if (!Number.isSafeInteger(id) || id < 1) continue;
    high = Math.max(high, id);
    if (m.seen === true) pending.delete(id);
    else if (same && id > floor && m.seen === false) pending.add(id);
  }
  if (!page.before) {
    const present = new Set(page.messages.map(m => Number(m.uid)));
    for (const id of pending) if (!present.has(id)) pending.delete(id);
  }
  return { validity, high, pending: page.unreadCount===0?[]:[...pending] };
}

// An authenticated Mail view knows immediately when its own inbox has changed.
export function reconcilePending(snapshot, event){
 if(!snapshot||!event||event.mailboxId)return snapshot;
 if(event.unreadCount===0)return {...snapshot,pending:[]};
 if(event.uidValidity&&String(event.uidValidity)===snapshot.validity&&event.removed){
  return {...snapshot,pending:snapshot.pending.filter(id=>id!==Number(event.uid))};
 }
 return snapshot;
}
async function read(path) {
  const response = await fetch('/api/gryn/staff-mail/' + path, {
    cache: 'no-store', signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw Object.assign(Error('Mailbox unavailable'), {status: response.status});
  return response.json();
}

export function watchInbox(allowed, open) {
  let snapshot, failures = 0, checkStatus = 0, timer, running = false, next = 0, revision=0, email='';
  const banner = document.createElement('aside');
  banner.setAttribute('role', 'status');
  banner.style.cssText = 'position:fixed;right:12px;bottom:18px;z-index:9999;max-width:calc(100vw - 24px);padding:12px;background:#451854;color:white;border-radius:12px;box-shadow:0 4px 18px #0003';
  const action = document.createElement('button'), close = document.createElement('button');
  action.type = close.type = 'button';
  close.textContent = 'Dismiss';
  for (const b of [action,close]) b.style.cssText = 'background:white;color:#451854;padding:8px;border-radius:6px;margin:3px;cursor:pointer';
  banner.append(action, close);
  function dismiss() {
    revision++;
    if (snapshot) snapshot.pending = [];
    banner.remove();
  }
  close.onclick = dismiss;
  action.onclick = () => { if (allowed() && open()) dismiss(); };
  function show(){
    const n=snapshot?.pending.length||0;
    if(!n){banner.remove();return;}
    const label=n+' new '+(n===1?'email':'emails')+(email?' · '+email:'')+' · Review inbox now';
    if(action.textContent!==label)action.textContent=label;
    if(!banner.isConnected)document.body.append(banner);
  }
  document.addEventListener('gryn-mail-inbox-state',event=>{
    const d=event.detail;
    if(!allowed()||!d||d.mailboxId)return;
    revision++;
    snapshot=reconcilePending(snapshot,d);
    show();
    // An in-flight poll cannot resurrect a message just read or moved.
  });
  async function poll() {
    if (running) return;
    clearTimeout(timer);
    running = true;
    let delay = 60000;
    try {
      if (!allowed()) { dismiss(); snapshot = undefined; checkStatus = 0; return; }
      if (navigator.onLine === false || document.hidden) return;
      if (Date.now() >= checkStatus) {
        const status = await read('status');
        if (!status.connected || !status.networkEnabled || status.sampleMessages) {
          dismiss(); snapshot = undefined; delay = 300000; return;
        }
        email=String(status.email||'');
        checkStatus = Date.now() + 600000;
      }
      if (!allowed()) return;
      const startedAt=Date.now(), observedRevision=revision;
      const page = await read('inbox?folder=inbox&order=latest&q=');
      if (!allowed()) { dismiss(); snapshot = undefined; return; }
      if(observedRevision!==revision){delay=1000;return;}
      snapshot = advance(snapshot, page);
      if(Number.isSafeInteger(page.unreadCount))document.dispatchEvent(new CustomEvent('gryn-inbox-total',{detail:{unreadCount:page.unreadCount,startedAt}}));
      failures = 0;
      show();
    } catch (error) {
      if ([401,403].includes(error.status)) { dismiss(); snapshot = undefined; checkStatus = 0; }
      // Do not retain a stale alert when the server cannot confirm it.
      banner.remove();
      delay = Math.min(300000, 60000 * 2 ** ++failures);
    } finally {
      running = false;
      next = Date.now() + delay;
      timer = setTimeout(poll, delay);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() >= next) poll();
  });
  timer = setTimeout(poll, 3500);
}

