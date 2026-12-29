import {mountAppUpdates} from './app-updates.mjs';
// Shared install controls. The installed workspace continues using role-based login.
let installPrompt;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: window-controls-overlay)').matches||navigator.standalone===true;
if(standalone() && location.pathname==='/install.html')location.replace('/');
let button=document.querySelector('[data-gryn-install]');
const status=document.querySelector('#install-status');
function instructions(){
 const message='Open the browser menu to install GII CRM, or use the device instructions below. If already installed, launch it from its app icon.';
 if(status)status.textContent=message;
 document.querySelectorAll('details').forEach(d=>d.open=true);
}
if(button)button.addEventListener('click',async()=>{
 if(!installPrompt)return instructions();
 const prompt=installPrompt;installPrompt=null;
 try{await prompt.prompt();const choice=await prompt.userChoice;if(status)status.textContent=choice.outcome==='accepted'?'Installed. Open GII CRM from your app icon.':'Installation cancelled. You can try again.';}catch{instructions();}
});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;if(status)status.textContent='Your browser supports direct installation.';});
window.addEventListener('appinstalled',()=>{installPrompt=null;if(status)status.textContent='GII CRM is installed. Open the app icon to sign in.';});
if('serviceWorker' in navigator && window.isSecureContext)navigator.serviceWorker.register('/gryn-push-sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});

mountAppUpdates();
