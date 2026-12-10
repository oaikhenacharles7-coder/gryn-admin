import {directApplication} from './workflow-policy.mjs';
import {requestJSON} from './network-retry.mjs';
import {workflowActive,complianceRequired,approvalCurrent,approvalSnapshot,isMarketing} from './workflow-policy.mjs';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function workflowPanel(s,actor,a,v){if(!v&&directApplication(s,a))return '<p>Direct application entry · ready to record submission.</p>';if(!complianceRequired(s)||!a)return '';const u=s.staff.find(u=>u.id===actor),r=(v||a).complianceApproval,valid=approvalCurrent(s,a,v),release=a.submissionRelease?.snapshot===approvalSnapshot(s,a);return `<section class="panel" data-workflow-review data-review-snapshot="${E(approvalSnapshot(s,a,v))}"><h3>Document compliance</h3><p><strong>${valid?(v?'Approved':workflowActive(s)&&!release?'Approved · assignment or release required':'Approved · ready for submission'):r?.status==='Returned for correction'?'Returned for correction':r?'Review required — documents or details changed':'Awaiting review'}</strong>${r?' · '+E(s.staff.find(u=>u.id===r.by)?.name)+' · '+E(r.at):''}</p>${r?`<p ${r.status==='Returned for correction'?'role="alert"':''}>${E(r.note)}</p>`:''}${['Relationship Management','Operations'].includes(u?.accessRole)?`<label><input type="checkbox" data-compliance-checked> I have checked all uploaded documents and confirm they are okay.</label><label>Review note (required for corrections)<textarea data-compliance-note maxlength="4000"></textarea></label><button type="button" data-workflow-action="workflowApprove" data-app="${E(a.id)}" data-visa="${E(v?.id||'')}">Approve documents</button>${!v && !a.historical && !String(a.id).startsWith('hist26-') && !a.submittedAt && !a.visaId && a.status==='In review' ? `<button type="button" data-workflow-action="workflowReturn" data-app="${E(a.id)}">Return for correction</button>` : ''}`:'<p>Operations or the Relationship Manager responsible for this case can approve or return the documents.</p>'}${!v&&workflowActive(s)?`<p>Submission: ${release&&valid?'Released to assigned Admissions':'Awaiting Marketing release'}</p>${isMarketing(s,actor)?`<button type="button" data-ops="assignApplication" data-id="${E(a.id)}">Assign Admissions for processing</button><button type="button" data-workflow-action="workflowRelease" data-app="${E(a.id)}" ${valid?'':'disabled'}>Release for submission</button>`:''}`:''}<p role="status" aria-live="polite" data-review-feedback></p></section>`;}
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
