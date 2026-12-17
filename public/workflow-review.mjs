import {directApplication,reuseReview,repeatApplication,teamWorkflow,admissionProcessingScope} from './workflow-policy.mjs';
import {requestJSON} from './network-retry.mjs';
import {workflowActive,complianceRequired,approvalCurrent,approvalSnapshot,isMarketing} from './workflow-policy.mjs';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function reusePanel(s,a,check){
 const documents=[...(a.documents||[]),...(s.leads.find(l=>l.id===a.leadId)?.caseDocuments||[])];
 const list=docs=>docs.map(d=>E(d.category||d.name)).join(', ');
 const approved=check.reused.map(r=>documents.find(d=>d.id===r.id)).filter(Boolean);
 return `<div class="info"><strong>Document review for this application</strong>
 ${approved.length?'<p>Already approved · '+list(approved)+'</p>':''}
 ${check.pending.length?'<p>Check these files · '+list(check.pending)+'</p>':''}
 <p>${check.own?'Review the personal statement for this application.':'Upload a separate personal statement under Supporting documents. Remove any statement copied from another application first.'}</p></div>`;
}
export function workflowPanel(s,actor,a,v){if(!v&&directApplication(s,a))return '<p>Direct application entry · ready to record submission.</p>';if(!complianceRequired(s)||!a)return '';const u=s.staff.find(u=>u.id===actor),r=(v||a).complianceApproval,valid=approvalCurrent(s,a,v),release=a.submissionRelease?.snapshot===approvalSnapshot(s,a),check=!v&&!valid&&repeatApplication(s,a)?reuseReview(s,a):null;return `<section class="panel" data-workflow-review data-review-snapshot="${E(approvalSnapshot(s,a,v))}"><h3>Document compliance</h3>${!v&&valid&&r?.reused?.length?'<p>Previously approved documents reused · '+r.reused.length+'</p>':''}${check?reusePanel(s,a,check):""}<p><strong>${valid?(v?'Approved':workflowActive(s)&&!release?'Approved · assignment or release required':'Approved · ready for submission'):r?.status==='Returned for correction'?'Returned for correction':r?'Review required — documents or details changed':'Awaiting review'}</strong>${r?' · '+E(s.staff.find(u=>u.id===r.by)?.name)+' · '+E(r.at):''}</p>${r?`<p ${r.status==='Returned for correction'?'role="alert"':''}>${E(r.note)}</p>`:''}${(u?.accessRole==='Operations'||u?.accessRole==='Relationship Management'&&(!teamWorkflow(s)||admissionProcessingScope(s,actor,s.leads.find(l=>l.id===a.leadId))))?`<label><input type="checkbox" data-compliance-checked> ${check?'I checked this application’s personal statement, any new or changed files and the case details.':'I checked the uploaded documents and case details.'}</label><label>Review note (required for corrections)<textarea data-compliance-note maxlength="4000"></textarea></label><button type="button" data-workflow-action="workflowApprove" ${check&&!check.own?'disabled':''} data-app="${E(a.id)}" data-visa="${E(v?.id||'')}">${check&&!check.pending.length?'Approve personal statement':'Approve documents'}</button>${!v && !a.historical && !String(a.id).startsWith('hist26-') && !a.submittedAt && !a.visaId && a.status==='In review' ? `<button type="button" data-workflow-action="workflowReturn" data-app="${E(a.id)}">Return for correction</button>` : ''}`:'<p>Operations or the Relationship Manager responsible for this case can approve or return the documents.</p>'}${!v&&workflowActive(s)?`<p>Submission: ${release&&valid?'Released to assigned Admissions':'Awaiting Marketing release'}</p>${isMarketing(s,actor)?`<button type="button" data-ops="assignApplication" data-id="${E(a.id)}">Assign Admissions for processing</button><button type="button" data-workflow-action="workflowRelease" data-app="${E(a.id)}" ${valid?'':'disabled'}>Release for submission</button>`:''}`:''}<p role="status" aria-live="polite" data-review-feedback></p></section>`;}
export function installWorkflowReview(ctx){
 document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-workflow-action]');
  if(!button)return;
  const panel=button.closest('[data-workflow-review]');
  if(panel.dataset.working)return;
  const action=button.dataset.workflowAction,feedback=panel.querySelector('[data-review-feedback]');
  const note=panel.querySelector('[data-compliance-note]')?.value.trim()||'';
  const checked=!!panel.querySelector('[data-compliance-checked]')?.checked;
  try{
   if(ctx.hasDrafts?.(button))throw Error('Save the changes to this form before recording a decision.');
   if(action==='workflowApprove'&&!checked)throw Error('Confirm that you have reviewed the uploaded documents.');
   if(action==='workflowReturn'&&!note)throw Error('Describe the correction the assigned officer needs to make.');
   panel.dataset.working='true';const controls=[...panel.querySelectorAll('[data-workflow-action]:enabled')];controls.forEach(b=>b.disabled=true);
   try{
    feedback.textContent='Saving your decision…';await ctx.flush();if(ctx.failed())throw Error('Pending changes could not sync. Retry after the CRM reconnects.');
    const data=await requestJSON('/api/gryn/action',{action,appId:button.dataset.app,visaId:button.dataset.visa||undefined,checked,note,reviewSnapshot:panel.dataset.reviewSnapshot},{attempts:3,onRetry:()=>{feedback.textContent='Reconnecting to save the same decision…';}});
    ctx.apply(data);
    const text=action==='workflowReturn'?'Returned to the assigned officer for correction.':action==='workflowApprove'?(button.dataset.visa?'Visa document approval saved.':data.state?.applications?.find(a=>a.id===button.dataset.app)?.submissionRelease?.staffId?'Approval saved and released to Admissions.':'Approval saved. Assign an Admissions officer for handoff.'):'Submission release saved.';
    if(ctx.finish)ctx.finish(button,text);else ctx.open(button.dataset.app,button.dataset.visa);
    ctx.toast(text);
   }finally{delete panel.dataset.working;controls.forEach(b=>b.disabled=false);}
  }catch(error){feedback.textContent=error.message;ctx.toast(error.message);}
 });
}
