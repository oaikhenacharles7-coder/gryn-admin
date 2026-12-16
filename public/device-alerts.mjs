const supported=()=>('serviceWorker'in navigator)&&('PushManager'in window)&&('Notification'in window)&&window.isSecureContext;
const keyBytes=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(x.length/4)*4,'=')),c=>c.charCodeAt(0));
async function call(root,body){
 const r=await fetch(root+'/portal-push',{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw Error('Device alerts unavailable. Please sign in again.');
 return r.json();
}
export function mountDeviceAlerts({root,actor,anchor,toast}){
 if(!actor||!anchor||!supported())return;
 let button=document.querySelector('[data-device-alerts]');
 if(button?.dataset.actor===actor)return;
 button?.remove();
 button=document.createElement('button');button.type='button';button.className='secondary smallbtn';button.dataset.deviceAlerts='true';button.dataset.actor=actor;button.textContent='Device alerts';anchor.before(button);
 // The settings request does not prompt for permission.
 let config=null;
 call(root).then(c=>{config=c;button.hidden=!c.enabled}).catch(()=>button.hidden=true);
 button.addEventListener('click',()=>{
  if(!config?.enabled){toast('Device alerts are unavailable.');return}
  const old=document.getElementById('grynPushSettings');if(old?.open)return;
  const dialog=document.createElement('dialog');dialog.id='grynPushSettings';
  dialog.innerHTML='<h2>Device alerts</h2><p>Choose whether this browser can notify you about CRM updates while you are signed in. Alerts never contain case names or message text. Sign in and enable again after a session expires.</p><p role="status"></p><div style="display:flex;flex-wrap:wrap;gap:.5rem"><button type="button" data-enable>Enable alerts</button><button type="button" data-disable>Disable alerts</button><button type="button" data-close>Close</button></div>';
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.showModal();
  const status=dialog.querySelector('[role=status]');
  const toggle=async enable=>{
   if(button.dataset.actor!==actor||!button.isConnected)return;
   for(const b of dialog.querySelectorAll('button'))b.disabled=true;
   try{
    if(enable&&await Notification.requestPermission()!=='granted')throw Error('Notification permission was not granted. You can change browser settings later.');
    if(!enable){const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager.getSubscription();if(sub){try{await call(root,{action:'disable',endpoint:sub.endpoint,actor});}finally{await sub.unsubscribe();}}status.textContent='Device alerts disabled.';return;}
    const existing=await navigator.serviceWorker.getRegistration('/');
    if(existing?.active&&!existing.active.scriptURL.endsWith('/gryn-push-sw.js'))throw Error('An existing app service worker needs attention.');
    await navigator.serviceWorker.register('/gryn-push-sw.js',{scope:'/'});const ready=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Notification setup timed out. Try again.')),15000))]);
    let sub=await ready.pushManager.getSubscription();
    const expected=keyBytes(config.publicKey),actual=sub?.options?.applicationServerKey?new Uint8Array(sub.options.applicationServerKey):null;
    if(sub&&(!actual||actual.length!==expected.length||actual.some((v,i)=>v!==expected[i]))){await sub.unsubscribe();sub=null;}
    sub??=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:expected});
    if(button.dataset.actor!==actor||!button.isConnected){await sub.unsubscribe();throw Error('Your account changed. Enable alerts again after signing in.');}
    try{await call(root,{action:'enable',endpoint:sub.endpoint,consent:true,actor});}catch(e){await sub.unsubscribe();throw e;}
    status.textContent='Device alerts enabled for this sign-in.';
   }catch(e){status.textContent=e.message||'Alerts could not be configured.';}finally{for(const b of dialog.querySelectorAll('button'))b.disabled=false;}
  };
  dialog.querySelector('[data-enable]').onclick=()=>toggle(true);
  dialog.querySelector('[data-disable]').onclick=()=>toggle(false);
 });
}
export function clearDeviceAlertControl(){
 document.querySelector('[data-device-alerts]')?.remove();
 document.getElementById('grynPushSettings')?.close();
}
