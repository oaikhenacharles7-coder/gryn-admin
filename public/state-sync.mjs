const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),object=x=>x&&typeof x==='object'&&!Array.isArray(x),unsafe=k=>['__proto__','prototype','constructor'].includes(k);
const trackedTimes=new Set(['updatedAt','lastWorkedAt','lastFollowUpAt','attendedAt']);
const appendRegisters=new Set(['documents','caseDocuments','staffNotes']);
const keyed=rows=>Array.isArray(rows)&&rows.every(r=>object(r)&&typeof r.id==='string'&&r.id&&!unsafe(r.id))&&new Set(rows.map(r=>r.id)).size===rows.length;
export function mergeFields(before,local,shared,path=[],conflicts=[],choose){
 if(equal(local,before))return structuredClone(shared);
 if(equal(shared,before)||equal(local,shared))return structuredClone(local);
 if(object(before)&&object(local)&&object(shared)){const result={};for(const key of new Set([...Object.keys(before),...Object.keys(local),...Object.keys(shared)])){if(unsafe(key))throw Error('Invalid field.');const v=mergeFields(before[key],local[key],shared[key],[...path,key],conflicts,choose);if(v!==undefined)result[key]=v;}return result;}
 // Work timestamps are metadata: retain the latest recorded work, never the oldest stale stamp.
 if(path.length===1&&trackedTimes.has(path[0])&&Number.isFinite(Date.parse(local))&&Number.isFinite(Date.parse(shared)))return Date.parse(local)>=Date.parse(shared)?local:shared;
 // Separate attachments/notes added concurrently are independent, not conflicting replacements.
 if(path.length===1&&appendRegisters.has(path[0])&&[before,local,shared].every(keyed)){
  const old=new Map(before.map(r=>[r.id,r])), mine=new Map(local.map(r=>[r.id,r])), theirs=new Map(shared.map(r=>[r.id,r]));
  if([...old.keys()].every(id=>mine.has(id)&&theirs.has(id))){const result=[];for(const id of new Set([...theirs.keys(),...mine.keys()])){const value=mergeFields(old.get(id),mine.get(id),theirs.get(id),[...path,id],conflicts,choose);if(value!==undefined)result.push(value);}return result;}
 }
 const selected=choose?.(path,local,shared);if(selected==='local')return structuredClone(local);if(selected==='shared')return structuredClone(shared);conflicts.push({path,local,shared});return structuredClone(local);
}
export function rebaseChanges(shared,changes,choose){const output=[],conflicts=[];for(const change of changes){if(unsafe(change.key)||unsafe(change.id))throw Error('Invalid record.');const current=Array.isArray(shared[change.key])?shared[change.key].find(r=>r.id===change.id):shared[change.key]?.[change.id];const fields=[];const presence=change.key==='presence'&&current&&change.value&&Number.isFinite(Date.parse(current.at))&&Number.isFinite(Date.parse(change.value.at));const value=presence?structuredClone(Date.parse(change.value.at)>Date.parse(current.at)?change.value:current):mergeFields(change.before??undefined,change.value,current,[],fields,choose?(path,local,remote)=>choose(change,path,local,remote):undefined);conflicts.push(...fields.map(f=>({...f,key:change.key,id:change.id})));if(value!==undefined&&!equal(value,current))output.push({...change,before:current??null,value});}return {changes:output,conflicts};}
export function applyChanges(shared,changes){const result=structuredClone(shared);for(const c of changes){if(unsafe(c.key)||unsafe(c.id))throw Error('Invalid record.');if(Array.isArray(result[c.key])){const i=result[c.key].findIndex(r=>r.id===c.id);if(i<0)result[c.key].push(c.value);else result[c.key][i]=c.value;}else{result[c.key]??={};result[c.key][c.id]=c.value;}}return result;}

// Only form-owned records belong in the general save endpoint. Other data uses dedicated actions.
export const EDITABLE_REGISTERS=['staff','leads','applications','visas','payments','journals','vouchers','invoices','budgets','payslips','tasks','audit','notices','queries','appraisals','messages','chats','issues'];
export function changesBetween(before,after){const out=[];for(const key of EDITABLE_REGISTERS){const index=new Map();for(const item of before[key]||[])if(!index.has(item.id))index.set(item.id,item);for(const row of after[key]||[]){if(!row||typeof row.id!=='string'||!row.id)throw Error('A record is missing its reference. Your changes are retained.');const old=index.get(row.id);if(!equal(old,row))out.push({key,id:row.id,value:row,before:old??null});}}for(const [id,row] of Object.entries(after.presence||{})){if(!equal(before.presence?.[id],row))out.push({key:'presence',id,value:row,before:before.presence?.[id]??null});}return out;}

// Automatic activity is ephemeral. Never choose between two staff edits here.
export function recoverActivityCollision(baseline,state,server,actor) {
 const activity=c=>c.key==='presence'&&c.id===actor;
 if(!server.conflicts?.length||!server.conflicts.every(activity)||!server.state)return null;
 const edits=changesBetween(baseline,state);
 const business=edits.filter(c=>!activity(c));
 // A missing existing record may indicate a permission change. Do not recreate it.
 if(business.some(c=>c.before!=null&&(!Array.isArray(server.state[c.key])||
     !server.state[c.key].some(row=>row.id===c.id))))return null;
 const result=rebaseChanges(server.state,business);
 if(result.conflicts.length)return null;
 const next=applyChanges(server.state,result.changes);
 const local=state.presence?.[actor],remote=server.state.presence?.[actor];
 if(edits.some(activity)&&Number.isFinite(Date.parse(local?.at))&&
    (!remote||Date.parse(local.at)>Date.parse(remote.at))){
  next.presence??={};
  next.presence[actor]=structuredClone(local);
 }
 return next;
}

// Presence is best-effort telemetry, not unfinished staff work. Only business
// edits need a navigation guard if a save is genuinely still in flight.
export function hasBusinessEdits(before,after){return changesBetween(before,after).some(c=>c.key!=='presence');}
