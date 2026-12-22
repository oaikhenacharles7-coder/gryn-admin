export function createLiveInbox({root,active,onSignal,onStatus=()=>{},origin=()=>location.origin}){
 let ws,timer,renew,attempt=0,epoch=0,connecting=false,mode='Connecting…';
 const status=()=>mode;
 function set(value){mode=value;onStatus(value);if(typeof document!=='undefined')for(const n of document.querySelectorAll('[data-si-status]'))n.textContent=value;}
 function stop(){epoch++;connecting=false;clearTimeout(timer);clearTimeout(renew);const current=ws;ws=null;try{current?.close()}catch{}}
 function retry(){clearTimeout(timer);if(!active()||navigator.onLine===false)return;set('Automatic refresh · reconnecting live alerts');timer=setTimeout(connect,Math.min(60000,2000*2**Math.min(attempt++,5)));}
 async function connect(){
  if(connecting||ws||!active())return;if(navigator.onLine===false){set('Offline · reconnects automatically');return;}
  const generation=++epoch;connecting=true;
  try{
   const r=await fetch(root+'/live-ticket?origin='+encodeURIComponent(origin()),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('Live ticket unavailable');const {url}=await r.json(),u=new URL(url);if(u.protocol!=='wss:'||u.pathname!=='/live-inbox'||!u.hostname.endsWith('.workers.dev'))throw Error('Invalid live endpoint');
   if(generation!==epoch||!active())return;
   const socket=new WebSocket(url);ws=socket;
   socket.onopen=()=>{if(ws!==socket)return;attempt=0;set('Live · messages update automatically');onSignal();renew=setTimeout(()=>{stop();connect();},540000);};
   socket.onmessage=e=>{if(ws===socket&&active()&&e.data==='changed')onSignal();};
   socket.onclose=()=>{if(ws!==socket)return;ws=null;clearTimeout(renew);retry();};
   socket.onerror=()=>{try{socket.close()}catch{}};
   timer=setTimeout(()=>{if(ws===socket&&socket.readyState===0)socket.close()},12000);
  }catch{if(generation===epoch)retry();}finally{if(generation===epoch)connecting=false;}
 }
 const resume=()=>{if(active())connect();else stop();};
 window.addEventListener('online',resume);window.addEventListener('offline',()=>{stop();set('Offline · reconnects automatically');});window.addEventListener('pagehide',stop);window.addEventListener('pageshow',resume);
 return {connect,stop,status};
}
