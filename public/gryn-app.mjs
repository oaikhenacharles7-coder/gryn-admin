// Only shared install controls; the application continues using existing role-based login.
let installPrompt;
let button;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function showInstructions(){
 const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Install GRYN CRM');
 dialog.style.cssText='max-width:min(420px,calc(100vw - 32px));border:1px solid #ddd;border-radius:14px;padding:24px;color:#21212b;background:white;box-shadow:0 20px 80px #0003';
 dialog.innerHTML='<h2 style="margin-top:0">Install GRYN CRM</h2><p><strong>Desktop:</strong> Open this site in Edge or Chrome and select Install app from the browser menu.</p><p><strong>Windows startup:</strong> In Edge Apps, turn on Auto-start on device login.</p><p><strong>Android:</strong> Select Install app or Add to Home screen in the browser menu.</p><p><strong>iPhone/iPad:</strong> Open in Safari, select Share, then Add to Home Screen.</p><p>Sign in using your authorised Admin or Staff account. Internet access is required for CRM records.</p><button type="button" style="min-height:44px;padding:8px 20px;border-radius:8px;background:#452165;color:white;border:0">Close</button>';
 document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
function mount(){
 if(standalone()||button)return;
 const host=document.querySelector('.access-inner,.header-right')||document.querySelector('main');
 if(!host)return;
 button=document.createElement('button');button.type='button';button.textContent='Install GRYN CRM';button.setAttribute('data-gryn-install','');button.style.cssText='min-height:44px;padding:9px 16px;border-radius:9px;border:1px solid #8460a1;color:#452165;background:#fff;font:600 14px system-ui;cursor:pointer;margin:8px;white-space:nowrap';
 button.onclick=async()=>{if(!installPrompt)return showInstructions();const prompt=installPrompt;installPrompt=null;try{await prompt.prompt();await prompt.userChoice;}catch{showInstructions();}};
 host.append(button);
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;mount();});
window.addEventListener('appinstalled',()=>{installPrompt=null;button?.remove();button=null;});
mount();
if('serviceWorker' in navigator && window.isSecureContext)navigator.serviceWorker.register('/gryn-push-sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
