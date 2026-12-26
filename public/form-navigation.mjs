import {draftTarget,draftQueue,changedDraftFields,restoreDraftFields,fieldValue,formDraftFields} from './form-draft-sync.mjs';
export function controlKeys(els){const counts=new Map();return els.map(el=>{const base=el.name+'|'+el.type+'|'+(el.dataset?.draftKey||'');const index=counts.get(base)||0;counts.set(base,index+1);return base+'|'+index;});}
export function restoreDraftControls(els,values){const keys=controlKeys(els),byKey=new Map(keys.map((k,i)=>[k,els[i]]));for(const v of values){const el=byKey.get(v.key);if(!el)continue;if(v.type==='file'){try{el.files=v.files;}catch{}}else if(['checkbox','radio'].includes(v.type))el.checked=v.checked;else el.value=v.value;}}
// Selected files remain in memory only. Text in supported case forms is
// saved privately by the CRM; no applicant data is put in browser storage.
export function installFormNavigation(ctx){
 const modal=document.querySelector('#dialog'),body=document.querySelector('#dialogbody'),title=document.querySelector('#dialogtitle');
 const drafts=new Map(),history=[],initials=new WeakMap();let stack=[],parked=null,restoring=false;
 const sensitive=f=>f.dataset.sensitive==='true'||!!f.querySelector('input[type="password"],input[autocomplete="one-time-code"],input[name*="password" i],input[name*="secret" i],input[name*="token" i],input[name="otp" i]');
 const controls=(f,includeDisabled=false)=>[...f.querySelectorAll('input[name],select[name],textarea[name]')].filter(e=>!e.closest('[data-workflow-review]')&&(includeDisabled||!e.disabled)&&!['submit','button','reset','password','hidden'].includes(e.type));
 const identity=f=>{const target=draftTarget(f);if(target)return ctx.actor()+'|case|'+target.kind+'|'+target.id;const d={...f.dataset};delete d.unsaved;delete d.submitting;return ctx.actor()+'|'+ctx.route()+'|'+JSON.stringify(d);};
 const content=f=>f.matches('#content form,#dialogbody form')&&!!(f.dataset.form||f.dataset.enhanceForm||f.dataset.opsForm||f.dataset.workspaceForm||f.dataset.caseForm)&&!sensitive(f)&&!f.hasAttribute('data-avatar-upload');
 const snapshot=(f,includeDisabled=false)=>{const els=controls(f,includeDisabled),keys=controlKeys(els);return els.map((el,index)=>({key:keys[index],name:el.name,type:el.type,value:el.value,checked:el.checked,files:el.type==='file'?el.files:null}));};
 const same=(a,b)=>!!a&&a.type===b.type&&(b.type==='file'?(!a.files?.length&&!b.files?.length||a.files===b.files):['checkbox','radio'].includes(b.type)?a.checked===b.checked:a.value===b.value);
 const changed=f=>{const base=new Map((initials.get(f)||[]).map(x=>[x.key,x]));return snapshot(f).filter(v=>v.type==='file'?!!v.files?.length:!same(base.get(v.key),v));};
 function status(entry){
  const f=entry.form;if(!f?.isConnected)return;
  const s=f.querySelector('[data-draft-status]'),discard=f.querySelector('[data-discard-draft]');if(!s)return;
  const q=entry.queue?.snapshot();
  s.textContent=q?.remote?'Another window has a newer draft. Choose which version to keep.':entry.conflicts?.length?'Draft has a newer shared value. Choose which version to edit.':entry.unsafe?'Selected files or other changes remain in this window. Confirm the form to save them.':q?.error&&entry.dirty?'Draft sync delayed. Retrying when connected.':entry.dirty&&q?.pending?'Saving draft…':entry.dirty&&q?.loaded?'Draft saved automatically':entry.dirty?'Draft retained in this window':'';
  if(discard)discard.hidden=!(entry.dirty||entry.conflicts?.length);
  const choices=f.querySelector('[data-draft-conflict]');
  if(choices)choices.hidden=!(entry.conflicts?.length||q?.remote);
 }
 function entryFor(f){
  const k=identity(f);let entry=drafts.get(k);if(entry){entry.form=f;return entry;}
  entry={key:k,form:f,actor:ctx.actor(),target:draftTarget(f),values:[],dirty:false,unsafe:false,conflicts:[]};
  if(entry.target)entry.queue=draftQueue(entry.target,undefined,()=>status(entry));
  drafts.set(k,entry);return entry;
 }
 function capture(f){
  if(!f||restoring||!content(f)||!initials.has(f))return;
  const entry=entryFor(f),values=changed(f);
  entry.values=values;entry.dirty=values.length>0;
  if(entry.dirty)f.dataset.unsaved='true';else delete f.dataset.unsaved;
  if(entry.target){
   const base=new Map(initials.get(f).map(e=>[e.name,['checkbox','radio'].includes(e.type)?e.checked:e.value]));
   const durable=changedDraftFields(entry.target.kind,base,controls(f));
   const names=new Set(durable.map(x=>x.name));
   entry.unsafe=values.some(v=>!names.has(v.name)||v.type==='file'||v.type==='radio');
   entry.local=durable;
   if(entry.queue.snapshot().loaded&&!entry.conflicts.length&&!entry.queue.snapshot().remote)entry.queue.set(durable);
  }else entry.unsafe=entry.dirty;
  status(entry);
 }
 function restoreFields(f,fields){
  const first=restoreDraftFields(controls(f),fields);
  if(first.restored.length)document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:f}));
  const second=restoreDraftFields(controls(f),first.conflicts);
  if(second.restored.length)document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:f}));
  return {restored:[...first.restored,...second.restored],conflicts:second.conflicts};
 }
 function restore(f){
  if(f.dataset.sensitive==='true')return false;
  const e=drafts.get(identity(f));if(!e?.dirty)return false;
  // Unsupported text and selected files stay local. Supported fields restore
  // against their original value, never blindly over a changed shared record.
  restoring=true;
  try{
   if(e.target){
    const pending=e.local||e.queue.snapshot().fields;
    const check=restoreFields(f,pending);
    e.conflicts=check.conflicts;
    const allowed=formDraftFields[e.target.kind];
    restoreDraftControls(controls(f),e.values.filter(v=>!allowed.has(v.name)));
   }else restoreDraftControls(controls(f),e.values);
  }finally{restoring=false;}
  f.dataset.unsaved='true';return true;
 }
 async function loadEntry(e){
  if(!e.queue||e.loading||e.queue.snapshot().loaded||e.actor!==ctx.actor()||e.finalized)return;
  e.loading=true;
  try{
   const data=await e.queue.load();
   if(drafts.get(e.key)!==e||e.actor!==ctx.actor()||e.finalized)return;
   const f=e.form;
   if(f?.isConnected){
    restoring=true;
    let check;
    try{check=restoreFields(f,data.fields);}finally{restoring=false;}
    e.conflicts=check.conflicts;
    capture(f);
    if(check.restored.length)document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:f}));
   }else if(e.dirty&&!data.fields.length){e.queue.set(e.local||[]);}
   else if(e.dirty&&data.fields.length){e.conflicts=data.fields;}
  }catch{status(e);if(e.dirty&&!e.finalized&&e.actor===ctx.actor()){clearTimeout(e.retry);e.retry=setTimeout(()=>loadEntry(e),5000);}}finally{e.loading=false;}
 }
 function frame(){return {title:title.textContent,nodes:[...body.childNodes],scroll:modal.scrollTop};}
 function show(f){restoring=true;title.textContent=f.title;body.replaceChildren(...f.nodes);if(!modal.open)modal.showModal();modal.scrollTop=f.scroll;restoring=false;decorate();}
 function flushDrafts(){for(const e of drafts.values())if(e.queue&&e.dirty&&!e.conflicts.length&&!e.queue.snapshot().remote){if(e.queue.snapshot().loaded)e.queue.flush();else loadEntry(e);}}
 function beforeOpen(){if(!restoring&&modal.open&&body.childNodes.length){for(const f of body.querySelectorAll('form[data-unsaved]'))capture(f);const secret=body.querySelector('form');if(secret&&sensitive(secret))secret.reset();else stack.push(frame());}if(stack.length>12)stack.shift();flushDrafts();}
 function previous(){if(modal.open){for(const f of body.querySelectorAll('form[data-unsaved]'))capture(f);parked=frame();if(stack.length)show(stack.pop());else modal.close();notice();flushDrafts();return;}const dest=history.pop()||'dashboard';restoring=true;ctx.go(dest);restoring=false;flushDrafts();}
 function routeChange(to){if(to!==ctx.route()&&!restoring)history.push(ctx.route());if(history.length>30)history.shift();flushDrafts();}
 async function saved(f){
  const e=drafts.get(identity(f));delete f.dataset.unsaved;stack=[];parked=null;
  for(const current of document.querySelectorAll('form'))if(identity(current)===identity(f)){delete current.dataset.unsaved;for(const input of current.querySelectorAll('input[type="file"]'))input.value='';}
  if(e){
   e.finalized=true;clearTimeout(e.retry);e.values=[];e.local=[];e.dirty=false;e.unsafe=false;e.conflicts=[];
   if(e.queue){
    try{
     if(!e.queue.snapshot().loaded)await e.queue.load();
     if(e.queue.snapshot().remote)throw Error('Another window retains its own draft.');
     e.queue.set([]);await e.queue.flush();if(e.queue.snapshot().pending)await e.queue.flush();
    }catch{/* The record was already committed. The private draft expires. */}
    e.queue.stop();
   }
   if(drafts.get(e.key)===e)drafts.delete(e.key);
  }
  notice();
 }
 function discardClose(){for(const f of body.querySelectorAll('form[data-unsaved]'))capture(f);stack=[];parked=null;modal.close();flushDrafts();notice();}
 function notice(){
  let n=document.querySelector('#formDraftNotice');if(!n){n=document.createElement('div');n.id='formDraftNotice';document.querySelector('main').prepend(n);}
  n.hidden=!parked;n.replaceChildren();if(!parked)return;
  const b=document.createElement('button');b.type='button';b.className='secondary smallbtn';b.textContent='Resume form';b.onclick=()=>{const p=parked;parked=null;show(p);notice();};n.append(b);
 }
 function decorate(){
  for(const f of document.querySelectorAll('#content form,#dialogbody form')){
   if(!content(f)||f.querySelector('.form-navigation'))continue;
   initials.set(f,snapshot(f,true));
   const e=entryFor(f),restored=restore(f);
   const bar=document.createElement('div');bar.className='form-navigation';
   const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='← Previous';b.onclick=previous;
   const help=document.createElement('small');help.dataset.draftStatus='';help.setAttribute('role','status');
   const discard=document.createElement('button');discard.type='button';discard.className='secondary smallbtn';discard.dataset.discardDraft='';discard.textContent='Discard draft';discard.hidden=true;discard.onclick=()=>{f.reset();saved(f).then(()=>{if(modal.open)modal.close();else ctx.go(ctx.route());});};
   const conflict=document.createElement('span');conflict.dataset.draftConflict='';conflict.hidden=true;
   const choice=(label,useDraft)=>{const btn=document.createElement('button');btn.type='button';btn.className='secondary smallbtn';btn.textContent=label;btn.onclick=()=>{
    const remote=e.queue?.snapshot().remote;
    let choices=e.conflicts;
    if(remote){
     choices=e.queue.acceptRemote()||[];
     if(useDraft){
      // Revert the local draft fields to their currently displayed record
      // baseline before applying the explicitly selected saved draft.
      const names=new Set((e.local||[]).map(x=>x.name));
      restoreDraftControls(controls(f),initials.get(f).filter(v=>names.has(v.name)));
     }
    }
    if(useDraft)for(const v of choices){const el=controls(f).find(x=>x.name===v.name);if(el&&el.type==='checkbox')el.checked=v.value;else if(el&&(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===v.value&&!o.disabled)))el.value=v.value;}
    e.conflicts=[];capture(f);document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:f}));};
    return btn;};
   conflict.append(choice('Use my saved draft',true),choice('Keep current form values',false));
   bar.append(b,help,discard,conflict);f.prepend(bar);status(e);
   if(restored)document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:f}));
   if(e.queue&&!e.queue.snapshot().loaded)loadEntry(e);
  }
  notice();
 }
 const unsafe=()=>[...drafts.values()].some(e=>e.dirty&&(e.unsafe||!e.queue||!e.queue.snapshot().loaded||e.queue.snapshot().pending||e.conflicts?.length));
 document.addEventListener('input',e=>{if(e.target.name&&!e.target.closest('[data-workflow-review]'))capture(e.target.closest('form'));},true);
 document.addEventListener('change',e=>{if(e.target.name&&!e.target.closest('[data-workflow-review]'))capture(e.target.closest('form'));},true);
 document.addEventListener('gryn:form-draft-updated',e=>capture(e.detail));
 document.addEventListener('gryn:form-saved',e=>saved(e.detail));
 modal.addEventListener('cancel',e=>{e.preventDefault();discardClose();});
 window.addEventListener('online',flushDrafts);
 window.addEventListener('pagehide',flushDrafts);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDrafts();});
 // Warn only when the work is genuinely not recoverable (offline, selected
 // files, concurrent draft edits), not for an acknowledged server draft.
 window.addEventListener('beforeunload',e=>{if(unsafe()){e.preventDefault();e.returnValue='';}});
 document.addEventListener('invalid',e=>{e.target.setAttribute('aria-invalid','true');},true);
 document.addEventListener('input',e=>e.target.removeAttribute('aria-invalid'));
 new MutationObserver(()=>decorate()).observe(document.querySelector('#content'),{childList:true});
 return {beforeOpen,decorate,previous,routeChange,discardClose,saved,hasDrafts:unsafe,reset:()=>{for(const e of drafts.values()){clearTimeout(e.retry);e.queue?.stop();}drafts.clear();stack=[];parked=null;notice();}};
}
