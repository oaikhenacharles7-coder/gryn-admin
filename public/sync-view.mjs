import {centralHealthMarkup,refreshSystemHealth} from './system-health.mjs';
// Rebuild only from the exact immutable baseline used to request this response.
export function unpack(data,base){
 if(!data.patch)return data.state;
 const next=Object.create(null),size=new Map(data.patch.shape);
 for(const [key,len] of size){
  if(['__proto__','prototype','constructor'].includes(key))throw Error('Invalid state key');
  if(len===-1)next[key]=base[key];
  else{
   next[key]=Array.isArray(base[key])?base[key].slice(0,len):[];
   next[key].length=len;
  }
 }
 for(const [key,offset,value] of data.patch.changed){
  if(!size.has(key))throw Error('Unrecognised state field');
  if(offset===-1)next[key]=value;
  else for(let i=0;i<value.length;i++)next[key][offset+i]=value[i];
 }
 return structuredClone({...next});
}
export function interval(mode,route,idle,failures){
 if(failures)return Math.min(120000,10000*2**Math.min(failures-1,4));
 if(idle)return mode==='low'?90000:60000;
 if(route==='chat'||route==='notifications')return mode==='low'?20000:8000;
 return mode==='low'?45000:15000;
}

export function preference(){
 try{return localStorage.getItem('gryn.dataMode')==='low'?'low':'auto';}catch{return 'auto';}
}
export function lowData(){
 const net=navigator.connection;
 return preference()==='low'||!!net?.saveData||['slow-2g','2g','3g'].includes(net?.effectiveType)||net?.downlink>0&&net.downlink<1||net?.rtt>=500;
}
export function healthPanel(manager){
 return `<section class="panel" id="syncHealth"><h2>Connection &amp; data usage</h2>
 <label>Data usage <select id="syncMode"><option value="auto">Automatic</option><option value="low" ${preference()==='low'?'selected':''}>Low data</option></select></label>
 <p>Low data checks for updates less often and pauses automatic news downloads. Changes still save when you work.</p>
 <p data-sync-state role="status"></p><button type="button" class="secondary" id="refreshSync">Check for updates</button>
 ${manager?'<h3>System health · this tab</h3><p data-sync-stats></p><small>Counts since opening this workspace. Sizes show decoded sync responses only.</small>':''}
 </section>`+(manager?centralHealthMarkup():'');
}
export function startSync({pull,status,route,idle}){
 let running=false,timer,failures=0,last=0,checks=0,changed=0,bytes=0,duration=0,failed=0;
 let mailCount=0,mailErrors=0,lastMail=0,scriptErrors=0,failedSaves=0;
 document.addEventListener('gryn-mail-timing',e=>{mailCount++;lastMail=e.detail.ms;if(!e.detail.ok)mailErrors++;show();});
 document.addEventListener('gryn-save-error',()=>{failedSaves++;show();});
 window.addEventListener('error',()=>{scriptErrors++;show();});
 window.addEventListener('unhandledrejection',()=>{scriptErrors++;show();});
 let message='Waiting for the first update check';
 function show(){
  const summary=document.querySelector('[data-sync-state]');
  if(!summary)return;
  summary.textContent=[navigator.onLine===false?'Offline':lowData()?'Low data':'Online',message,last?'Last check '+new Date(last).toLocaleTimeString():'',status()].filter(Boolean).join(' · ');
  const detail=document.querySelector('[data-sync-stats]');
  if(detail)detail.textContent=checks+' completed checks · '+changed+' updated views · '+failed+' failed checks · '+Math.round(bytes/1024)+' KB received · '+duration+' ms last check · '+mailCount+' mail requests ('+mailErrors+' failed, '+lastMail+' ms last) · '+failedSaves+' save errors · '+scriptErrors+' browser errors';
 }
 function schedule(){
  clearTimeout(timer);show();
  if(document.hidden||navigator.onLine===false)return;
  timer=setTimeout(()=>run(),interval(lowData()?'low':'normal',route(),idle(),failures));
 }
 async function run(force=false){
  if(running||document.hidden||navigator.onLine===false)return;
  running=true;clearTimeout(timer);
  try{
   const start=performance.now();
   const result=await pull(force);
   if(!result){message='Syncing changes';return;}
   failures=0;last=Date.now();duration=Math.round(performance.now()-start);
   checks++;bytes+=result.bytes||0;
   if(result.updated)changed++;
   message=result.note||'Up to date';
  }catch(e){failures++;failed++;message='Update delayed. Retrying automatically.';}
  finally{running=false;schedule();}
 }
 document.addEventListener('visibilitychange',()=>document.hidden?schedule():run());
 window.addEventListener('online',()=>run());
 window.addEventListener('offline',schedule);
 document.addEventListener('change',e=>{
  if(e.target.id!=='syncMode')return;
  try{localStorage.setItem('gryn.dataMode',e.target.value);}catch{message='Browser blocked this preference.';}
  schedule();
 });
 document.addEventListener('click',e=>{if(e.target.closest('#refreshSync'))run(true);const button=e.target.closest('[data-system-health-refresh]');if(button)void refreshSystemHealth(button);});
 schedule();
 return {show,schedule,run};
}
