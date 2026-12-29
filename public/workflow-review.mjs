import {installCompliancePreviews} from './compliance-preview.mjs';
import {isApplication} from './application-rules.mjs';
import {directApplication,reuseReview,repeatApplication,teamWorkflow,admissionOfficer,admissionProcessingScope} from './workflow-policy.mjs';
import {canEdit} from './enterprise.mjs';
import {requestJSON} from './network-retry.mjs';
import {workflowActive,complianceRequired,approvalCurrent,approvalSnapshot,isMarketing,snapshotMatches,reviewedCaseDetails,approvalProblem} from './workflow-policy.mjs';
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
const live=x=>x&&!x.historical&&!x.archived&&!x.testRecord&&!String(x.id).startsWith('hist26-');
const closed=new Set(['Rejected','Cancelled','Enrolled','Visa Submitted','Visa Received']);
function visaActive(s,a,v,l){
 return live(a)&&live(v)&&live(l)&&a.visaId===v.id&&v.appId===a.id&&v.leadId===l.id&&v.status==='Visa pending'&&!closed.has(a.status)&&!closed.has(l.status)&&(v.documents||[]).some(d=>d?.id&&!d.internal);
}
function correctionPending(s,a,v){
 const r=v?.complianceApproval,request=v?.complianceReviewRequest;
 return r?.status==='Returned for correction'&&(!(v.documents||[]).some(d=>d?.id&&!d.internal)||((!r.snapshot||snapshotMatches(s,a,v,r.snapshot))&&!(request?.status==='Pending'&&snapshotMatches(s,a,v,request.snapshot))));
}
function canDecide(s,actor,u,a,v,valid,reviewOnly){
 const l=s.leads.find(x=>x.id===a.leadId);
 if(!l||!u||u.frozen||u.loggedOut||!['Operations','Relationship Management'].includes(u.accessRole)||['applications','compliance',...(v?['visa']:[])].some(menu=>u.disabledMenus?.includes(menu))||(teamWorkflow(s)&&l.admissionId===actor&&admissionOfficer(s,l)?.id===actor))return false;
 if(v)return visaActive(s,a,v,l)&&!correctionPending(s,a,v);
 const local=u.accessRole==='Operations'||(teamWorkflow(s)?admissionProcessingScope(s,actor,l):l.relationshipId===actor||l.staffId===actor||s.staff.some(t=>t.managerId===actor&&[l.staffId,l.admissionId].includes(t.id)));
 if(local||reviewOnly)return true;
 if(valid||!live(a)||!live(l))return false;
 return a.status==='In review'&&!a.visaId&&!a.submittedAt&&(a.complianceReviewRequest?.status==='Pending'||(a.complianceApproval?.status!=='Returned for correction'&&(isApplication(a)||l.caseDocuments?.some(d=>d.id&&!d.internal))));
}
function visaResubmit(s,actor,u,a,v,reviewOnly){
 const l=s.leads.find(x=>x.id===a.leadId);
 if(reviewOnly||!v||!visaActive(s,a,v,l)||!correctionPending(s,a,v)||!canEdit(s,actor,'visa',l)||(!['Owner','Operations','Relationship Management'].includes(u?.accessRole)&&v.assigneeId!==actor))return '';
 return `<div class="info"><strong>Return addressed?</strong><p>Save the corrected files or details. If the correction did not change a file, confirm it below and request a fresh review.</p><label><input type="checkbox" data-compliance-checked> I have completed the requested corrections.</label><label>What was corrected?<textarea data-compliance-note maxlength="4000"></textarea></label><button type="button" data-workflow-action="workflowRequestReview" data-app="${E(a.id)}" data-visa="${E(v.id)}">Request visa re-review</button></div>`;
}
function caseContext(s,a,v,valid){
 const request=(v||a).complianceReviewRequest,requested=request?.status==='Pending'&&snapshotMatches(s,a,v,request.snapshot);

 const d=reviewedCaseDetails(s,a);
 const rows=[['Institution',d.school],['Course',d.course],['Destination',d.country],['Programme',d.program],['Qualification route',d.qualification],['Previous visa refusal',d.refusal],['Refusal details',d.refusalDetails],['Admission notes',d.note]];
 return '<div class="info"><strong>Case details included in this review</strong>'+rows.filter(([,value])=>value!==undefined).map(([label,value])=>'<p>'+E(label)+': '+E(value)+'</p>').join('')+
 (requested&&!valid?'<p>Review requested · authorised compliance reviewers notified.</p>':'')+
 (!d.school&&!v?'<p>Institution not recorded. Confirm and save before application submission.</p>':'')+
 (!d.program?'<p>Programme not recorded. Confirm before application submission.</p>':'')+
 (!d.refusal?'<p>Visa refusal history not recorded. Confirm before application submission.</p>':'')+
 (!v&&a.status==='In review'&&!a.refusalDeclaration?'<p>The Admissions officer must confirm the refusal declaration before submission.</p>':'')+
 (!valid&&v?.complianceReviewRequest&&!correctionPending(s,a,v)?'<p>Visa documents awaiting compliance verification'+(v.complianceReviewRequest.reviewers?.length?' · authorised reviewers notified.':' · no eligible reviewer currently assigned.')+'</p>':'')+(v&&request?.note?'<p><strong>Correction response:</strong> '+E(request.note)+'</p>':'')+'</div>';
}
export function workflowPanel(s,actor,a,v,reviewOnly=false){if(!v&&directApplication(s,a))return '<p>Direct application entry · ready to record submission.</p>';if(!complianceRequired(s)||!a)return '';const u=s.staff.find(u=>u.id===actor),r=(v||a).complianceApproval,valid=approvalCurrent(s,a,v),release=snapshotMatches(s,a,null,a.submissionRelease?.snapshot),check=!v&&!valid&&repeatApplication(s,a)?reuseReview(s,a):null;return `<section class="panel" data-workflow-review data-review-snapshot="${E(approvalSnapshot(s,a,v))}" data-review-decision="${E(JSON.stringify(r||null))}"><h3>Document compliance</h3>${caseContext(s,a,v,valid)}${!v&&valid&&r?.reused?.length?'<p>Previously approved documents reused · '+r.reused.length+'</p>':''}${check?reusePanel(s,a,check):""}${!reviewOnly&&!v&&!valid&&a.status==='In review'&&!a.visaId&&!a.submittedAt&&canEdit(s,actor,'applications',s.leads.find(l=>l.id===a.leadId))?'<button type="button" data-workflow-action="workflowRequestReview" data-app="'+E(a.id)+'" '+(a.complianceReviewRequest?.status==='Pending'&&snapshotMatches(s,a,null,a.complianceReviewRequest.snapshot)?'disabled':'')+'>Request review of saved details</button>':''}<p><strong>${valid?(v?'Approved':workflowActive(s)&&!release?'Approved · assignment or release required':'Approved · ready for submission'):r?.status==='Returned for correction'?(v&&!correctionPending(s,a,v)?'Awaiting re-review':'Returned for correction'):r?'Review required — documents or details changed':'Awaiting review'}</strong>${r?' · '+E(s.staff.find(u=>u.id===r.by)?.name)+' · '+E(r.at):''}</p>${!valid?'<p role="status">'+E(v&&r?.status==='Returned for correction'&&!correctionPending(s,a,v)?'Corrections sent for review. A reviewer must check the latest saved version.':approvalProblem(s,a,v))+'</p><p>Save all case details before requesting a decision. Only the saved version can be reviewed.</p>':''}${r?`<p ${r.status==='Returned for correction'?'role="alert"':''}>${E(r.note)}</p>`:''}${visaResubmit(s,actor,u,a,v,reviewOnly)}${canDecide(s,actor,u,a,v,valid,reviewOnly)?`<label><input type="checkbox" data-compliance-checked> ${check?'I checked this application’s personal statement, any new or changed files and the case details.':'I checked the uploaded documents and case details.'}</label><label>Review note (required for corrections)<textarea data-compliance-note maxlength="4000"></textarea></label><button type="button" data-workflow-action="workflowApprove" ${v&&valid?'disabled':''} ${check&&!check.own?'disabled':''} data-app="${E(a.id)}" data-visa="${E(v?.id||'')}">${check&&!check.pending.length?'Approve personal statement':'Approve documents'}</button>${v||(!a.historical && !String(a.id).startsWith('hist26-') && !a.submittedAt && !a.visaId && a.status==='In review') ? `<button type="button" data-workflow-action="workflowReturn" data-app="${E(a.id)}" data-visa="${E(v?.id||'')}">Disapprove / Return for correction</button>` : ''}`:'<p>An authorised compliance reviewer can approve or return the documents.</p>'}${!v&&workflowActive(s)?`<p>Submission: ${release&&valid?'Released to assigned Admissions':'Awaiting Marketing release'}</p>${isMarketing(s,actor)?`<button type="button" data-ops="assignApplication" data-id="${E(a.id)}">Assign Admissions for processing</button><button type="button" data-workflow-action="workflowRelease" data-app="${E(a.id)}" ${valid?'':'disabled'}>Release for submission</button>`:''}`:''}<p role="status" aria-live="polite" data-review-feedback></p></section>`;}
export function installWorkflowReview(ctx){
 installCompliancePreviews();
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
   if(action==='workflowRequestReview'&&button.dataset.visa&&(!checked||!note))throw Error('Confirm and describe the completed corrections.');
   panel.dataset.working='true';const controls=[...panel.querySelectorAll('[data-workflow-action]:enabled')];controls.forEach(b=>b.disabled=true);
   try{
    feedback.textContent='Saving your decision…';await ctx.flush();if(ctx.failed())throw Error('Pending changes could not sync. Retry after the CRM reconnects.');
    const data=await requestJSON('/api/gryn/action',{action,appId:button.dataset.app,visaId:button.dataset.visa||undefined,checked,note,reviewSnapshot:panel.dataset.reviewSnapshot,reviewDecision:panel.dataset.reviewDecision},{attempts:3,onRetry:()=>{feedback.textContent='Reconnecting to save the same decision…';}});
    ctx.apply(data);
    const text=action==='workflowRequestReview'?(button.dataset.visa?'Visa corrections sent for re-review.':'Latest saved application details sent for compliance review.'):action==='workflowReturn'?(button.dataset.visa?'Visa documents returned to the assigned officer for correction.':'Returned to the assigned officer for correction.'):action==='workflowApprove'?(button.dataset.visa?'Visa document approval saved.':data.state?.applications?.find(a=>a.id===button.dataset.app)?.submissionRelease?.staffId?'Approval saved and released to Admissions.':'Approval saved. Assign an Admissions officer for handoff.'):'Submission release saved.';
    if(ctx.finish)ctx.finish(button,text);else ctx.open(button.dataset.app,button.dataset.visa);
    ctx.toast(text);
   }finally{delete panel.dataset.working;controls.forEach(b=>b.disabled=false);}
  }catch(error){feedback.textContent=error.message;ctx.toast(error.message);}
 });
}
