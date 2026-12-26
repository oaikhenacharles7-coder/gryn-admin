// Only these types can be parked securely on the server. No credentials,
// selected files, email sending, account creation or workflow decisions.
const lead='name email phone dateOfBirth passportNumber refusalHistory dependentStatus program staffId source referralId country course school intake intakeYear relationshipId createdByStaffId notes staffNotes leadStatus visaType';
const app='status manualRank manualNotes program topUpQualification incompleteDocumentsNote englishRequired school course country intake intakeYear passportNumber dependentStatus applicationNotes refusalHistory refusalDetails refusalDeclaration submissionRoute';
const visa='status type passport travelDate appointmentDate reference assigneeId notes';
const fields={lead,app,visa,directApplication:lead,directVisa:lead,multiApplication:'school course country intake intakeYear',payment:'amount currency paidDate type staffId reference notes',newPayment:'appId origin',daily:'tasks',addTask:'text'};
export const formDraftFields=Object.fromEntries(Object.entries(fields).map(([kind,names])=>[kind,new Set(names.split(' '))]));
export function draftTarget(form){
 const kind=form.dataset.form;
 if(!Object.hasOwn(formDraftFields,kind)||form.dataset.sensitive==='true')return null;
 return {kind,id:form.dataset.id||''};
}
export const fieldValue=el=>['checkbox','radio'].includes(el.type)?!!el.checked:el.value;
export function changedDraftFields(kind,initial,controls){
 const allowed=formDraftFields[kind],out=[];
 if(!allowed)return out;
 for(const el of controls){
  if(el.disabled||!allowed.has(el.name)||!initial.has(el.name)||['file','password','hidden','radio'].includes(el.type))continue;
  const base=initial.get(el.name),value=fieldValue(el);
  if(base!==value)out.push({name:el.name,base,value});
 }
 return out;
}
// Do not overwrite shared record fields changed by someone else since drafting.
export function restoreDraftFields(controls,fields){
 const byName=new Map(controls.filter(el=>!el.disabled&&!['password','file','hidden','radio'].includes(el.type)).map(el=>[el.name,el]));
 const restored=[],conflicts=[];
 for(const f of fields){
  const el=byName.get(f.name);
  if(!el){conflicts.push(f);continue;}
  const value=fieldValue(el);
  if(value===f.value)continue; // This value was already committed.
  if(value!==f.base||el.tagName==='SELECT'&&![...el.options].some(o=>o.value===f.value&&!o.disabled)){conflicts.push(f);continue;}
  if(el.type==='checkbox')el.checked=f.value;else el.value=f.value;
  restored.push(f);
 }
 return {restored,conflicts};
}
export async function draftRequest(target,body,fetcher=fetch){
 const url='/api/gryn/form-drafts';
 const response=await fetcher(body?url:url+'?'+new URLSearchParams(target),{
  method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',
  ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify({...target,...body}),keepalive:true}:{}),
  signal:AbortSignal.timeout(15000)
 });
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(data.error||'Draft sync unavailable.'),{status:response.status});
 return data;
}
// Serialize writes so an older response cannot mark a newer edit saved.
export function draftQueue(target,request=draftRequest,onChange=()=>{}){
 let loaded=false,revision=null,fields=[],confirmed=[],pending=false,running=null,error=null,remote=null,stopped=false,timer,attempt=0;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const snapshot=()=>({loaded,pending:pending||!!running||!same(fields,confirmed),error,remote,fields,confirmed});
 function changed(){onChange(snapshot());}
 async function load(){
  if(loaded)return {fields:confirmed};
  if(running)return running;
  running=(async()=>{const data=await request(target);if(stopped)return data;revision=data.revision;confirmed=data.fields;fields=data.fields;loaded=true;error=null;return data;})();
  try{return await running;}catch(e){error=e;throw e;}finally{running=null;changed();}
 }
 function set(next){if(stopped)return;fields=structuredClone(next);pending=!same(fields,confirmed);changed();clearTimeout(timer);if(pending)timer=setTimeout(()=>flush(),800);}
 async function flush(){
  clearTimeout(timer);
  if(stopped||!loaded)return;
  if(running)return running;
  if(same(fields,confirmed)){pending=false;changed();return;}
  error=null;const sending=structuredClone(fields),expected=revision;
  running=(async()=>{
   try{
    const data=await request(target,{revision:expected,fields:sending});
    if(stopped)return;
    revision=data.revision;confirmed=sending;attempt=0;
   }catch(e){
    if(stopped)return;
    // A dropped response can have committed. Reconcile without replacing
    // a different draft saved by another tab.
    try{const latest=await request(target);if(!stopped&&same(latest.fields,sending)){revision=latest.revision;confirmed=sending;attempt=0;return;}if(latest.revision!==expected){remote=latest;e=Object.assign(Error('Another window has a newer draft.'),{status:409});}}catch{}
    error=e;
   }
  })();
  changed();
  try{await running;}finally{
   running=null;pending=!same(fields,confirmed);changed();
   if(!stopped&&pending&&(!error||![400,401,403,409,413].includes(error.status)))timer=setTimeout(()=>flush(),error?Math.min(30000,1000*2**Math.min(attempt++,5)):0);
  }
 }
 return {load,set,flush,snapshot,acceptRemote(){if(!remote)return null;const chosen=remote;revision=chosen.revision;confirmed=structuredClone(chosen.fields);fields=structuredClone(chosen.fields);remote=null;error=null;pending=false;changed();return chosen.fields;},stop(){stopped=true;clearTimeout(timer);}};
}
