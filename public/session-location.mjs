// No automatic permission bypass, no tracking of agents/students, no background service.
export function installSessionLocation({actor,active,anchor,toast,request=fetch,geo=navigator.geolocation}){
 if(!actor||!anchor)return {stop(){}};
 const button=document.createElement('button');button.type='button';button.className='secondary smallbtn';button.dataset.sessionLocation='';anchor.before(button);
 let watch=null,token=0,timer=null,latest=null,enabled=false,pending=false,lastSent=0;
 const preference='gryn.location.optin.'+actor;const pref=()=>{try{return localStorage.getItem(preference)==='yes'}catch{return false}};const setPref=value=>{try{value?localStorage.setItem(preference,'yes'):localStorage.removeItem(preference)}catch{}};
 const post=async data=>{const result=await request('/api/gryn/modules/location',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});if(!result.ok)throw Error(result.status===401?'Session expired':'Location update unavailable');return result.json();};
 const show=(text)=>{button.textContent=text;button.setAttribute('aria-pressed',String(enabled));};
 async function publish(){if(!enabled||!active()||!latest||pending||Date.now()-latest.timestamp>300000||Date.now()-lastSent<45000)return;const t=token;pending=true;try{await post({status:'shared',consent:true,latitude:Math.round(latest.coords.latitude*100)/100,longitude:Math.round(latest.coords.longitude*100)/100,accuracy:Math.max(1000,latest.coords.accuracy)});if(t===token){lastSent=Date.now();show('Location sharing on · stop');}else if(!enabled)post({status:'stopped'}).catch(()=>{});}catch(e){if(t===token){show('Location unavailable · stop');if(e.message==='Session expired')stop();}}finally{pending=false;}}
 function stop(notify=true){token++;lastSent=0;enabled=false;latest=null;if(watch!==null){geo?.clearWatch(watch);watch=null;}clearInterval(timer);show('Share work location');if(notify)post({status:'stopped'}).catch(()=>{});}
 function start(automatic=false){
  if(!geo||!active()){toast('Location is not available on this device.');return;}
  if(!automatic&&!confirm('Share approximate work location with Owner and Operations while signed in, including future sessions on this device? Only the latest location is kept. You can stop or withdraw permission at any time. Background or closed apps may suspend updates.'))return;
  setPref(true);enabled=true;show('Requesting location · stop');const t=++token;
  watch=geo.watchPosition(p=>{if(enabled&&t===token&&active()){latest=p;publish();}},e=>{if(t!==token)return;const status=e.code===1?'denied':'unavailable';setPref(false);stop(false);post({status}).catch(()=>{});toast('Location '+status+'. You can work without sharing.');},{enableHighAccuracy:false,maximumAge:60000,timeout:20000});
  timer=setInterval(()=>{if(!active())stop();else if(!document.hidden)geo.getCurrentPosition(p=>{if(enabled&&t===token){latest=p;publish();}},()=>{}, {enableHighAccuracy:false,maximumAge:60000,timeout:20000});},60000);
 }
 button.onclick=()=>{if(enabled){setPref(false);stop();}else start();};show('Share work location');if(pref()&&geo&&navigator.permissions?.query)navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted'&&active())start(true);else if(p.state==='denied')setPref(false);}).catch(()=>{});window.addEventListener('pagehide',()=>stop(false),{once:true});return {stop,button};
}
