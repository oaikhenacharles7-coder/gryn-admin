// QA only. Synthetic accounts and data. No production API, service keys, or databases.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {freshState} from '../public/workflow.mjs';
import {migrate} from '../public/enterprise.mjs';
import {applyChanges,rebaseChanges} from '../public/state-sync.mjs';

export const origin='http://localhost:8765';
export const credentials={one:'qa-owner@example.invalid',two:'qa-operations@example.invalid',admission:'qa-admissions@example.invalid',password:'QA-fixture-only'};
export function makeFixture(){
 let state=migrate(freshState()),version=1;
 const owner=state.staff.find(x=>x.id==='demo-owner'),operator=state.staff.find(x=>x.id==='demo-ops');
 Object.assign(owner,{name:'QA Owner',email:credentials.one});
 Object.assign(operator,{name:'QA Operations',email:credentials.two});
 const names=['QA Ada Test','QA Daniel Test','QA Grace Test'];
 state.leads.forEach(l=>{l.name=names[Number(l.id.split('-').at(-1))-1];l.email=l.id+'@example.invalid';l.school='QA University';});
 state.applications.forEach(a=>{a.applicationReference='QA-APP-'+a.id.split('-').at(-1);a.school='QA University';a.course='QA Course';});
 Object.assign(state,{payments:[],journals:[],audit:[],referrals:[],notifications:[],conversations:[],quickMessages:[],cases:[],activityLog:[],avatarDirectory:[],workReport:{},loginStarts:{},timerEnds:{},settings:{},drafts:[]});
 const admission=state.staff.find(x=>x.id==='staff-1');
 Object.assign(admission,{name:'QA Admissions',email:credentials.admission,accessRole:'Admission Team'});
 state.tasks.push({id:'qa-admission-today',staffId:admission.id,day:new Date(Date.now()+3600000).toISOString().slice(0,10),text:'QA daily plan',done:false});
 const initial=structuredClone(state);
 const sessions=new Map(),drafts=new Map(),receipts=new Map();
 const starts=new Map(),presence={},suppressed=new Set(),failedHeartbeat=new Set();
 const observe=(id,headers,beat)=>{
  if(suppressed.has(id))return;
  const now=Date.now(),p=presence[id]||{},age=beat?.idleForMs??(headers['x-gryn-foreground']==='1'?Number(headers['x-gryn-idle-ms']):undefined);
  const kind=beat?.device||headers['x-gryn-device'];
  const interaction=Number.isFinite(age)?Math.max(p.interaction||0,now-age):p.interaction||0;
  presence[id]={seen:now,interaction,at:interaction?new Date(interaction).toISOString():null,menu:beat?.menu||headers['x-gryn-page']||p.menu||'dashboard',device:kind==='mobile'?'Mobile':kind==='desktop'?'Desktop':p.device||'Unknown',mode:beat?.away||headers['x-gryn-away']==='1'?'Away':now-interaction>=300000?'Idle':'Active',source:beat?'heartbeat':headers['x-gryn-foreground']==='1'?'foreground':'request',foregroundAt:headers['x-gryn-foreground']==='1'&&!beat?now:p.foregroundAt||0};
 };
 const viewPresence=()=>({serverTime:Date.now(),liveSessions:Object.fromEntries([...sessions.values()].map(id=>[id,{started:starts.get(id),expires:starts.get(id)+3600000}])),presence:structuredClone(presence),mail:[],minutes:[],completions:[],locations:{}});
 const delayConnection=(id,blocked)=>{if(blocked){suppressed.add(id);failedHeartbeat.add(id);presence[id]={...(presence[id]||{}),seen:Date.now()-240000,interaction:starts.get(id),at:new Date(starts.get(id)).toISOString()};}else suppressed.delete(id);};
 const heartbeatOnly=(id,blocked)=>blocked?failedHeartbeat.add(id):failedHeartbeat.delete(id);

 let stale=0,commits=0,denied=0,arrivals=0,admissionRequests=0,releaseRace;
 let race=new Promise(r=>releaseRace=r);
 let noteArrivals=0,releaseNotes;const noteRace=new Promise(r=>releaseNotes=r);
 const authorised=req=>sessions.get(/(?:^|;\s*)qa_session=([^;]+)/.exec(req.headers.cookie||'')?.[1]);
 const snapshot=actor=>{const copy=structuredClone(state);if(actor==='staff-1'){copy.leads=copy.leads.filter(l=>l.staffId===actor);const ids=new Set(copy.leads.map(l=>l.id));copy.applications=copy.applications.filter(a=>ids.has(a.leadId));copy.payments=copy.payments.filter(p=>copy.applications.some(a=>a.id===p.appId));copy.staff=copy.staff.filter(u=>u.id===actor||u.id==='demo-rm');copy.tasks=copy.tasks.filter(t=>t.staffId===actor);}return {actor,actors:[actor],version,state:copy};};
 const result=(res,code,value,headers={})=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(JSON.stringify(value));};
 async function read(req){let chunks=[];for await(const chunk of req)chunks.push(chunk);return JSON.parse(Buffer.concat(chunks).toString()||'{}');}
 const assets=path.resolve('.vercel/output/static');
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.jpg':'image/jpeg','.ico':'image/x-icon'};
 const server=http.createServer(async(req,res)=>{try{
  const u=new URL(req.url,origin),p=u.pathname;
  if(p==='/__qa/ready')return result(res,200,{isolated:true});
  const actor=authorised(req);
  if(p==='/api/gryn/login'&&req.method==='POST'){
   const d=await read(req);const id=d.email===credentials.one?'demo-owner':d.email===credentials.two?'demo-ops':d.email===credentials.admission?'staff-1':'';
   if(!id||d.password!==credentials.password)return result(res,401,{error:'Invalid fixture credentials'});
   const token=randomUUID();sessions.set(token,id);starts.set(id,Date.now());return result(res,200,{actor:id},{'Set-Cookie':'qa_session='+token+'; Path=/; HttpOnly; SameSite=Strict'});
  }
  if(p.startsWith('/api/')){
   if(!actor){denied++;return result(res,401,{error:'Sign in to isolated test workspace'});}
   if(p!=='/api/gryn/logout'&&!(p==='/api/gryn/modules/activity'&&req.method==='POST'))observe(actor,req.headers);

   if(p==='/api/gryn/system-health'&&req.method==='GET'){
     if(!['demo-owner','demo-ops'].includes(actor))return result(res,403,{error:'Owner or Operations only'});
     return result(res,200,{checkedAt:Date.now(),workspaceRevision:version,services:[{id:'database',label:'CRM database',status:'healthy',detail:'Synthetic read-only database',checkedAt:Date.now()},{id:'coridr',label:'Coridr document review',status:'not_configured',detail:'No provider configuration has been saved.',checkedAt:null},{id:'inbox',label:'Live messaging',status:'configured',detail:'Configured, not live-tested',checkedAt:null}]});
   }
   if(p==='/api/gryn/state'&&req.method==='GET'){if(actor==='staff-1'&&++admissionRequests===1)return result(res,503,{error:'Synthetic startup interruption'});return result(res,200,snapshot(actor));}
   if(p==='/api/gryn/state'&&req.method==='POST'){
    const b=await read(req);assert(Array.isArray(b.changes));
    const k=actor+':'+b._requestId;
    if(receipts.has(k))return result(res,200,receipts.get(k));
    // Deliberately force the two new payment submissions to overlap.
    if(b.changes.some(c=>c.key==='payments'&&!c.before)&&arrivals<2){
     arrivals++;if(arrivals===1)await Promise.race([race,new Promise(r=>setTimeout(r,10000))]);else releaseRace();
    }
    if(b.changes.some(c=>c.key==='payments'&&String(c.value?.notes).startsWith('QA competing note'))&&noteArrivals<2){
     noteArrivals++;if(noteArrivals===1)await Promise.race([noteRace,new Promise(r=>setTimeout(r,10000))]);else releaseNotes();
    }
    if(b.version!==version){
     stale++;const merged=rebaseChanges(state,b.changes);
     return result(res,409,{...snapshot(actor),conflict:true,conflicts:merged.conflicts});
    }
    const merged=rebaseChanges(state,b.changes);if(merged.conflicts.length){stale++;return result(res,409,{...snapshot(actor),conflict:true,conflicts:merged.conflicts});}
    // A fixture cannot mutate real records, and no network forwarding is provided.
    for(const c of merged.changes)assert(['payments','journals','audit','tasks','presence','staff'].includes(c.key),'Unexpected fixture write: '+c.key);
    state=applyChanges(state,merged.changes);version++;commits++;
    const saved=snapshot(actor);receipts.set(k,saved);return result(res,200,saved);
   }
   if(p==='/api/gryn/form-drafts'){
    const b=req.method==='GET'?Object.fromEntries(u.searchParams):await read(req);
    const k=actor+':'+b.kind+':'+(b.id||'');const prev=drafts.get(k)||{fields:[],revision:0};
    if(req.method==='GET')return result(res,200,prev);
    const next={fields:b.fields||[],revision:prev.revision+1};drafts.set(k,next);return result(res,200,next);
   }
   if(p==='/api/gryn/logout'){const token=/(?:^|;\s*)qa_session=([^;]+)/.exec(req.headers.cookie||'')?.[1];sessions.delete(token);return result(res,200,{ok:true},{'Set-Cookie':'qa_session=; Path=/; Max-Age=0'});}
   if(p==='/api/gryn/notifications')return result(res,200,{notifications:[]});
   if(p==='/api/gryn/modules/activity'){
     if(req.method==='POST'){const beat=await read(req);if(failedHeartbeat.has(actor))return result(res,503,{error:'Synthetic heartbeat interruption'});observe(actor,req.headers,beat);return result(res,200,{ok:true});}
     return result(res,200,viewPresence());
   }
   if(p.includes('location'))return result(res,200,{locations:{},status:'not-shared'});
   if(p.includes('unread'))return result(res,200,{unread:0,count:0});
   // Unsupported optional facilities fail closed; this test is not an email/notification integration test.
   return result(res,404,{error:'Not enabled in the isolated QA fixture'});
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return result(res,403,{error:'No external operations'});
  const relative=p==='/'?'index.html':decodeURIComponent(p.slice(1));
  const file=path.resolve(assets,relative);
  if(!file.startsWith(assets+path.sep))return result(res,403,{error:'Invalid path'});
  const buffer=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:buffer);
 }catch(error){if(error.code==='ENOENT')return result(res,404,{error:'Fixture asset not found'});console.error('fixture failure',error);if(!res.headersSent)result(res,500,{error:'Fixture assertion failed'});else res.end();}});
 return {server,initial,delayConnection,heartbeatOnly,status:()=>({presence:structuredClone(presence),state:structuredClone(state),version,stale,commits,denied,arrivals,noteArrivals,admissionRequests,sessions:[...sessions.values()]})};
}
