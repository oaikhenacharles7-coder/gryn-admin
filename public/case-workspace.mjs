import {appointmentUTC,appointmentLabel} from './interview-appointment.mjs';
import {isStatement} from './workflow-policy.mjs';
import {followupState} from './followup-state.mjs';
import {lowData} from './sync-view.mjs';
import {avatar} from './avatars.mjs';
import {uploadBatch,showUploadResults} from './upload-batch.mjs';
import {renderChatBody} from './chat-expressions.mjs';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>x?new Date(x).toLocaleString():'Not scheduled';
export function casePanel(leadId,appId=''){return `<section data-case-workspace data-lead="${E(leadId)}" data-app="${E(appId)}"></section>`;}
export function installCaseWorkspace({apiRoot='/api/gryn',beforeAction=async()=>{},afterAction=()=>{}}={}){
 const initialized=new WeakSet();
 async function request(path,body){const r=await fetch(apiRoot+'/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify({...body,_requestId:crypto.randomUUID()}):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load student updates.');return d;}
 function setup(root){if(initialized.has(root))return;initialized.add(root);if(!document.querySelector('#case-workspace-style')){const style=document.createElement('style');style.id='case-workspace-style';style.textContent='[data-case-workspace] [hidden]{display:none!important}[data-case-workspace] form{display:grid;gap:10px;padding:14px 0}[data-case-workspace] label{display:block;margin:8px 0}[data-case-workspace] textarea,[data-case-workspace] select,[data-case-workspace] input:not([type=checkbox]){box-sizing:border-box;width:100%;font:inherit;padding:9px;color:inherit;background:transparent;border:1px solid #a68db5;border-radius:6px}[data-case-workspace] details{padding:14px 0}[data-case-workspace] summary{cursor:pointer}';document.head.append(style);}root.style.cssText='border-top:2px solid #9672ac;margin-top:24px;padding-top:20px';root.innerHTML=`<h3>Student documents, follow-ups & chat</h3><p data-scope></p><p role="status" data-status>Loading student updates…</p><button type="button" data-case-refresh>Refresh updates</button><details open><summary><strong>Application conversation &amp; follow-ups</strong></summary><p data-chat-scope></p>
 <form data-case-form="caseMessage" data-update-form hidden>
 <label>Application<select name="messageAppId" data-chat-application></select></label>
 <label data-kind-label>Update type<select data-update-kind><option value="caseMessage">Team message</option><option value="caseFollowup">Follow-up / next action</option></select></label>
 <label data-topic>Message topic<select name="subject" data-chat-subject></select></label>
 <label>Update<textarea name="note" rows="3" maxlength="4000" required></textarea></label>
 <fieldset data-next-action disabled hidden><legend>Follow-up details</legend>
 <label>Responsible team member<select name="assignedTo" data-team></select></label>
 <label>Next action due<input name="dueAt" type="datetime-local"></label>
 <label data-visibility>Visibility<select name="visibility"><option value="internal">Internal team only</option><option value="shared">Share with linked agent / student</option></select></label>
 <label>Attach supporting documents<input name="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.docx,.pptx,.txt"></label>
 <label>Document category<select name="category" data-categories></select></label></fieldset>
 <button type="submit" data-save-update>Send team message</button></form>
 <h4>Update history</h4><div data-history></div></details><details><summary><strong>Student document library</strong></summary><div data-docs></div><form data-case-form="caseFiles"><label>Add student documents<input name="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.docx,.pptx,.txt" required></label><label>Document category<select name="category" data-categories></select></label><button type="submit">Upload documents</button></form><button type="button" data-case-reuse hidden>Use selected documents in this application</button></details>`;
 if(apiRoot==='/api/gryn'){
  const panel=document.createElement('section');panel.dataset.studentInterview='true';panel.hidden=true;
  panel.innerHTML='<h3>Student video interviews</h3><div data-interview-status></div><div data-interview-controls hidden><label data-invite-agent hidden><input type="checkbox" data-interview-agent> Include the linked authorised referral</label><label>Scheduled time (Lagos time, optional)<input type="datetime-local" data-interview-time></label><p>Leave blank for an immediate interview. Scheduled appointments reserve a 30-minute slot.</p><button type="button" data-create-interview>Invite linked student</button></div><button type="button" data-cancel-orphaned-interview hidden>Cancel inaccessible interview</button><div data-interview-reports></div>';
  root.prepend(panel);
 }
 if(root.pendingMailFile){
  const form=root.querySelector('[data-case-form="caseFiles"]');
  const transfer=new DataTransfer();transfer.items.add(root.pendingMailFile);
  form.elements.files.files=transfer.files;delete root.pendingMailFile;
  form.closest('details').open=true;
  form.querySelector('button').textContent='Save attachment to student profile';
  requestAnimationFrame(()=>form.scrollIntoView({block:'center'}));
 }
 const cats=['Other','CV','Passport','WAEC / NECO','WAEC / NECO PIN','Personal statement','Degree certificate','Transcript','Academic reference','Work reference','Research proposal','IELTS'];for(const select of root.querySelectorAll('[data-categories]'))select.innerHTML=cats.map(x=>`<option>${E(x)}</option>`).join('');
 let data;let chatFilter='';const status=t=>root.querySelector('[data-status]').textContent=t;const files=docs=>(docs||[]).map(d=>`<p><a href="${apiRoot}/files/${encodeURIComponent(d.id)}" target="_blank" rel="noopener">${E(d.name)}</a> <small>${E(d.category||'Other')}</small></p>`).join('');
 const updateForm=root.querySelector('[data-update-form]'),kind=root.querySelector('[data-update-kind]');
 function setMode(){
  const followup=kind.value==='caseFollowup',extra=root.querySelector('[data-next-action]');
  updateForm.dataset.caseForm=kind.value;
  updateForm.elements.messageAppId.required=!followup&&!!data.applications?.length;
  extra.disabled=!followup;extra.hidden=!followup;
  root.querySelector('[data-topic]').hidden=followup;
  updateForm.elements.subject.disabled=followup;updateForm.elements.subject.required=!followup;
  root.querySelector('[data-save-update]').textContent=followup?'Save follow-up':'Send team message';
  root.querySelector('[data-chat-scope]').textContent=followup?(data.external?'Shared with your linked case team.':'Choose who can see this follow-up. Internal team only is the default.'):'Visible to '+data.sharedWith+'.';
 }
 kind.onchange=setMode;
 let lastHistory;
 let revision=0;
 let loading=false;
 async function load({useCachedCase=false}={}){
 const version=++revision;
 loading=true;
 try{const next=useCachedCase&&data?data:await request('case-workspace?'+new URLSearchParams({leadId:root.dataset.lead,appId:root.dataset.app}));
 const chatData=chatFilter&&chatFilter!==root.dataset.app?await request('case-workspace?'+new URLSearchParams({leadId:root.dataset.lead,appId:chatFilter})):next;
 if(version!==revision||!root.isConnected)return;
 data=next;
 const interviewPanel=root.querySelector('[data-student-interview]');
 if(interviewPanel){
  interviewPanel.hidden=!!data.external||(!data.appId&&!(data.interviewReports||[]).length);
  const controls=interviewPanel.querySelector('[data-interview-controls]'),invite=interviewPanel.querySelector('[data-invite-agent]');
  controls.hidden=!data.canStartInterview||!!data.interviewOpen;
  interviewPanel.querySelector('[data-cancel-orphaned-interview]').hidden=!data.cancelOrphanedInterviewId;
  invite.hidden=!data.canInviteAgent;if(invite.hidden)invite.querySelector('input').checked=false;
  const info=interviewPanel.querySelector('[data-interview-status]');
  if(data.openInterviewId)info.innerHTML='<a class="secondary" target="_blank" rel="noopener" href="/meeting.html?id='+encodeURIComponent(data.openInterviewId)+'">Open interview</a>'+(data.interviewScheduledAt?' · '+E(appointmentLabel(data.interviewScheduledAt)):'');
  else info.textContent=data.interviewOpen?'An interview is already open for this application.':data.canStartInterview?'The invitation will go only to the linked active student portal account.':'A linked active student account and accessible application are required.';
  interviewPanel.querySelector('[data-interview-reports]').innerHTML=(data.interviewReports||[]).map(r=>'<p><a href="/meeting.html?id='+encodeURIComponent(r.id)+'" target="_blank" rel="noopener">Read completed interview report</a> · '+E(date(r.endedAt))+'</p>').join('');
 }
 
 root.querySelector('[data-scope]').textContent=data.student+' · '+(data.status||'In review')+(data.appId?' · Application follow-up':' · All student updates');const appSelect=root.querySelector('[data-chat-application]'),subjectSelect=root.querySelector('[data-chat-subject]'),appValue=appSelect.value||root.dataset.app,subjectValue=subjectSelect.value;appSelect.innerHTML='<option value="">Choose application</option>'+(data.applications||[]).map(a=>`<option value="${E(a.id)}">${E(a.school||'Application')} · ${E(a.course)} · ${E(a.status)}</option>`).join('');appSelect.required=!!data.applications?.length;appSelect.value=appValue;subjectSelect.innerHTML='<option value="">Choose message topic</option>'+(data.subjects||[]).map(x=>`<option>${E(x)}</option>`).join('');subjectSelect.value=subjectValue;if(!data.canMessage)kind.value='caseFollowup';root.querySelector('[data-kind-label]').hidden=!data.canMessage;updateForm.hidden=false;setMode();const team=root.querySelector('[data-team]'),selected=team.value;team.innerHTML=data.team.map(x=>`<option value="${E(x.id)}">${E(x.name)}</option>`).join('');if([...team.options].some(x=>x.value===selected))team.value=selected;team.closest('label').hidden=data.external;root.querySelector('[data-visibility]').hidden=data.external||!data.canMessage;const followup=followupState(chatData.applications||data.applications),open=data.followups.filter(followup.open),overdue=open.filter(followup.overdue);status(`${open.length} open follow-up(s), ${overdue.length} overdue. Updates refresh automatically while you work.`);const selectedDocs=new Set([...root.querySelectorAll('[data-reuse-document]:checked')].map(x=>x.value));root.querySelector('[data-docs]').innerHTML=data.documents.map(d=>`<label style="display:block">${data.canReuse&&!d.internal&&!isStatement(d)?`<input type="checkbox" data-reuse-document value="${E(d.id)}" ${data.applicationDocuments.some(x=>x.id===d.id)?'disabled':''}>`:''}${E(d.name)} · ${E(d.category||'Other')} ${d.internal?'(internal attachment)':data.applicationDocuments.some(x=>x.id===d.id)?'(already in application)':''}</label>`).join('')+files(data.documents);for(const box of root.querySelectorAll('[data-reuse-document]'))box.checked=selectedDocs.has(box.value);root.querySelector('[data-case-reuse]').hidden=!data.canReuse;root.querySelector('[data-case-form="caseFiles"]').hidden=!data.canUpload;const updates=[
    ...chatData.messages.filter(m=>!chatFilter||m.appId===chatFilter).map(m=>({at:m.at,html:`<article style="padding:10px 0;border-bottom:1px solid #b9a9c2">${avatar(m.from,m.byName,apiRoot)}<strong>${E(m.byName)}</strong>${m.subject?`<p class="chat-subject"><b>${E(m.subject)}</b></p>`:''}<p style="white-space:pre-wrap">${renderChatBody(m.body)}</p><small>${E(m.application)} · ${m.shared?'Shared conversation':'Internal team'} · ${date(m.at)}</small></article>`})),
    ...chatData.followups.filter(f=>!chatFilter||f.appId===chatFilter).map(f=>({at:f.at,html:`<article style="border-bottom:1px solid #b9a9c2;padding:12px 0"><strong>${E(followup.label(f))}${followup.overdue(f)?' · OVERDUE':''}</strong><p>${E(f.note)}</p><small>${E(f.application)} · ${E(f.byName)} · ${date(f.at)} · Responsible: ${E(f.assignedName)} · Due: ${date(f.dueAt)} · ${f.shared?'Shared':'Internal'}</small>${files(f.files)}${(f.history||[]).map(h=>`<p>Completed ${date(h.at)}: ${E(h.note)}</p>`).join('')}${!data.external&&followup.open(f)?`<form data-case-form="caseFollowupDone" data-followup="${E(f.id)}"><label>Completion / outcome note<input name="note" maxlength="4000" required></label><button>Complete follow-up</button></form>`:''}</article>`}))
   ];
   const history=root.querySelector('[data-history]');
   const drafts=new Map([...history.querySelectorAll('[data-followup]')].map(form=>[form.dataset.followup,form.elements.note.value]));
   const html=updates.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).map(entry=>entry.html).join('')||'<p>No updates yet.</p>';
   if(lastHistory!==html){
    history.innerHTML=html;lastHistory=html;
    for(const form of history.querySelectorAll('[data-followup]'))form.elements.note.value=drafts.get(form.dataset.followup)||'';
   }
 }catch(e){if(version===revision)status(e.message);}finally{if(version===revision)loading=false;}}

 async function action(body){await beforeAction();const r=await request('action',{...body,leadId:root.dataset.lead,appId:body.appId??(root.dataset.app||undefined)});afterAction(r);await load();}
 root.addEventListener('change',async e=>{if(e.target.matches('[data-chat-application]')){chatFilter=e.target.value;await load({useCachedCase:true});}});
 root.addEventListener('click',async e=>{if(e.target.matches('[data-cancel-orphaned-interview]')){const b=e.target;if(b.disabled||!data?.cancelOrphanedInterviewId||!confirm('Cancel this inaccessible interview? No completed report will be generated.'))return;b.disabled=true;try{await action({action:'meetingInterviewCancel',id:data.cancelOrphanedInterviewId});status('Inaccessible interview cancelled.');}catch(err){status(err.message);}finally{b.disabled=false;}return;}if(e.target.matches('[data-create-interview]')){const b=e.target;if(b.disabled)return;b.disabled=true;try{if(!data?.appId||!data.canStartInterview||data.interviewOpen)throw Error('An accessible application with a linked student is required.');await action({action:'meetingInterviewCreate',mode:'video',includeAgent:root.querySelector('[data-interview-agent]').checked,scheduledAt:appointmentUTC(root.querySelector('[data-interview-time]').value)});status('Student interview invitation created.');}catch(err){status(err.message);}finally{b.disabled=false;}return;}if(e.target.matches('[data-case-refresh]'))await load();if(e.target.matches('[data-case-reuse]')){e.target.disabled=true;try{const ids=[...root.querySelectorAll('[data-reuse-document]:checked')].map(x=>x.value);if(!ids.length)throw Error('Select documents to reuse first.');await action({action:'caseReuse',documentIds:ids});}catch(err){status(err.message);}finally{e.target.disabled=false;}}});
 root.addEventListener('submit',async e=>{const f=e.target;if(!f.matches('[data-case-form]'))return;e.preventDefault();e.stopPropagation();const buttons=[...f.querySelectorAll('button')];if(f.dataset.submitting)return;f.dataset.submitting='true';buttons.forEach(b=>b.disabled=true);const uploaded=[];let committed=false;try{status('Saving student update…');const b=Object.fromEntries(new FormData(f));delete b.files;if(f===updateForm){b.appId=b.messageAppId||undefined;delete b.messageAppId;if(f.dataset.caseForm==='caseMessage'&&data.applications?.length&&!b.appId)throw Error('Choose the application you are following up on.');if(f.dataset.caseForm==='caseMessage'&&!b.subject)throw Error('Choose a message topic.');}const list=f===updateForm&&kind.value==='caseMessage'?[]:[...(f.elements.files?.files||[])];if(list.length>30)throw Error('Choose up to 30 files per update.');const batch=await uploadBatch(list,async file=>{if(file.size>10*1024*1024)throw Error('This file is larger than 10 MB. Reduce its size and retry.');const id=crypto.randomUUID(),r=await fetch(apiRoot+'/files/'+id,{method:'PUT',body:file});if(!r.ok)throw Error((await r.json()).error);return {id,name:file.name,type:file.type,size:file.size,category:b.category||'Other'};});uploaded.push(...batch.accepted);if(list.length&&!uploaded.length){showUploadResults(batch.rejected,0);throw Error('No documents were uploaded. See the file-specific errors below. Your update has not been submitted.');}if(b.dueAt)b.dueAt=new Date(b.dueAt).toISOString();await action({...b,action:f.dataset.caseForm,followupId:f.dataset.followup,shared:data.external||b.visibility==='shared',files:uploaded});committed=true;showUploadResults(batch.rejected,uploaded.length);if(f===updateForm){const app=f.elements.messageAppId.value;f.reset();f.elements.messageAppId.value=app;if(!data.canMessage)kind.value='caseFollowup';setMode();}else f.reset();delete f.dataset.dirty;}catch(err){status(err.message);}finally{if(!committed)for(const file of uploaded)fetch(apiRoot+'/files/'+file.id,{method:'DELETE'}).catch(()=>{});delete f.dataset.submitting;buttons.forEach(b=>b.disabled=false);}});
 const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return}if(!loading&&navigator.onLine!==false&&!document.hidden&&root.getClientRects().length&&!root.querySelector('[data-submitting]'))load();},lowData()?90000:30000);load();
 }
 const selector='[data-case-workspace]';
 function scan(node){
  if(node.nodeType!==1)return;
  if(node.matches(selector))setup(node);
  node.querySelectorAll(selector).forEach(setup);
 }
 new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes)scan(node);
 }).observe(document.body,{childList:true,subtree:true});
 scan(document.body);
}
