export const WORKFLOW='marketing-compliance-v1';
export const workflowActive=s=>s.workflowPolicy===WORKFLOW;
export const teamWorkflow=s=>s.workflowPolicy==='team-compliance-v2';
export const complianceRequired=s=>workflowActive(s)||teamWorkflow(s);
const staff=(s,id)=>s.staff.find(u=>u.id===id);
export const isMarketing=(s,id)=>staff(s,id)?.accessRole==='Marketing Team'&&!staff(s,id)?.frozen&&!staff(s,id)?.loggedOut;
export function marketingContacts(s,l){const r=(s.referrals||[]).find(r=>r.id===(l?.referralId||l?.studentAccountId)),root=r?.parentAgentId?(s.referrals||[]).find(x=>x.id===r.parentAgentId):r;const id=root?.marketingId||l?.marketingId;return isMarketing(s,id)?[id]:[];}
export const referralCommunicator=(s,actor,l)=>!workflowActive(s)||!(l?.referralId||l?.studentAccountId)||['Owner','Operations','Relationship Management'].includes(staff(s,actor)?.accessRole)||marketingContacts(s,l).includes(actor);
export function isStatement(d){
 return /^(?:personal statement|statement of purpose|sop|motivation letter)$/i.test(String(d?.category||'').trim())||
 /(?:^|[^a-z])(?:personal[\s_-]*statement|statement[\s_-]*of[\s_-]*purpose|sop)(?:[^a-z]|$)/i.test(d?.name||'');
}
export function repeatApplication(s,a){
 if(!a?.leadId)return false;
 if(a.documentsInheritedFrom)return true;
 const list=(s.applications||[]).filter(x=>x.leadId===a.leadId&&!x.historical&&!String(x.id).startsWith('hist26-'));
 const first=list.find(x=>x.id===(s.leads||[]).find(l=>l.id===a.leadId)?.applicationId)||list[0];
 return !!first&&first.id!==a.id;
}
export function reuseReview(s,a){
 const lead=(s.leads||[]).find(l=>l.id===a.leadId);
 const group=(s.applications||[]).filter(x=>x.leadId===a.leadId&&!x.historical&&!String(x.id).startsWith('hist26-'));
 const primary=group.find(x=>x.id===lead?.applicationId);
 if(primary)group.unshift(...group.splice(group.indexOf(primary),1));
 const prior=group.slice(0,Math.max(0,group.findIndex(x=>x.id===a.id)));
 const eligible=!!lead&&group.length<=5&&group.some(x=>x.id===a.id);
 const visible=d=>d?.id&&!d.internal;
 const same=(d,x)=>d.id===x.id&&d.category===x.category&&d.name===x.name&&d.size===x.size;
 const files=[...(a.documents||[]),...(lead?.caseDocuments||[])].filter(visible);
 const reused=[],pending=[];
 for(const d of new Map(files.map(d=>[d.id,d])).values()){
  if(isStatement(d))continue;
  let match;
  if(eligible)for(const src of prior){
   const r=src.complianceApproval;
   if(r?.status!=='Approved'||!(s.staff||[]).some(u=>u.id===r.by&&['Operations','Relationship Management'].includes(u.accessRole)&&!u.frozen))continue;
   let snap;try{snap=JSON.parse(r.snapshot)}catch{continue}
   if(!snap||!lead.name||snap.student!==lead.name||r.reused?.some(x=>x.id===d.id))continue;
   if(![...(src.documents||[]),...(lead.caseDocuments||[])].some(x=>visible(x)&&same(d,x)))continue;
   if(![...(snap.documents||[]),...(snap.leadDocuments||[])].some(x=>same(d,x)))continue;
   match={id:d.id,source:src.id,by:r.by,at:r.at};break;
  }
  if(match)reused.push(match);else pending.push(d);
 }
 const statements=(a.documents||[]).filter(d=>visible(d)&&isStatement(d));
 const own=statements.some(d=>String(d.category).trim().toLowerCase()==='personal statement')&&
 statements.every(d=>!group.filter(x=>x.id!==a.id).some(src=>(src.documents||[]).some(x=>x.id===d.id)));
 return {reused,pending,statements,own,eligible};
}
export function reuseValid(s,a){
 const prior=a?.complianceApproval?.reused||[];
 if(!prior.length&&!repeatApplication(s,a))return true;
 const check=reuseReview(s,a);
 return check.eligible&&check.own&&prior.every(d=>check.reused.some(x=>x.id===d.id&&x.source===d.source&&x.by===d.by&&x.at===d.at));
}
export function reviewEvidence(s,a){
 const check=reuseReview(s,a);
 if(repeatApplication(s,a)&&!check.eligible)throw Error('Compliance reuse is limited to five applications for the same student.');
 if(repeatApplication(s,a)&&!check.own)throw Error('Upload a separate personal statement for this application before approval.');
 return check.reused;
}
const docs=rows=>(rows||[]).map(({id,category,name,size})=>({id,category,name,size}));
export function approvalSnapshot(s,a,v){const l=s.leads.find(l=>l.id===a.leadId)||{};return JSON.stringify({student:l.name,leadDocuments:docs(l.caseDocuments),documents:docs(a.documents),visaDocuments:docs(v?.documents),school:a.school,course:a.course,program:a.program,country:a.country,qualification:a.topUpQualification,refusal:a.refusalHistory,refusalDetails:a.refusalDetails,note:a.incompleteDocumentsNote});}
export function approvalCurrent(s,a,v){const r=(v||a)?.complianceApproval;return !!(r?.status==='Approved'&&(v||reuseValid(s,a))&&r.snapshot===approvalSnapshot(s,a,v)&&['Relationship Management','Operations'].includes(staff(s,r.by)?.accessRole));}
export function assertCompliance(s,a,v){if(complianceRequired(s)&&!approvalCurrent(s,a,v))throw Error('Document compliance approval is required from a Relationship Manager or Operations.');}
export function directApplication(s,a){
 return !!(a&&!a.visaId&&!repeatApplication(s,a)&&a.complianceApproval?.status!=='Returned for correction'&&(a.entryOrigin==='direct'||(s.activityLog||[]).some(e=>e.recordId===a.id&&e.action==='Created direct application')));
}
export function assertSubmissionRelease(s,a){if(directApplication(s,a))return;assertCompliance(s,a);if(!workflowActive(s))return;if(a.submissionRelease?.snapshot!==approvalSnapshot(s,a))throw Error('Marketing must release this approved application to Admissions for submission.');}
export function validateWorkflowChanges(s,n,actor,changes){if(!complianceRequired(s))return;for(const c of changes){if(workflowActive(s)&&c.key==='leads'){const old=s.leads.find(l=>l.id===c.id);if(old&&['staffId','admissionId','relationshipId','applicationAssignedBy','marketingId'].some(k=>JSON.stringify(old[k])!==JSON.stringify(c.value[k])))throw Error('Use Marketing assignment controls to assign leads.');if(!old&&c.value.staffId!==actor)throw Error('Capture the lead under your account; Marketing assigns it to Admissions.');}if(['applications','visas'].includes(c.key)){const old=s[c.key].find(a=>a.id===c.id),a=c.value;for(const k of ['complianceApproval','submissionRelease','entryOrigin'])if(JSON.stringify(old?.[k])!==JSON.stringify(a[k]))throw Error('Use the compliance approval and Marketing release controls.');if(c.key==='applications'&&a.status==='Application submitted'&&old?.status!==a.status){if(workflowActive(s)&&n.leads.find(l=>l.id===a.leadId)?.admissionId!==actor)throw Error('Only the Admission Officer assigned by Marketing may submit this application.');assertSubmissionRelease(n,a);}if(c.key==='visas'&&a.status==='Visa Submitted'&&old?.status!==a.status)assertCompliance(n,n.applications.find(x=>x.id===a.appId),a);}}}
