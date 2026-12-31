export const WORKFLOW='marketing-compliance-v1';
export const workflowActive=s=>s.workflowPolicy===WORKFLOW;
export const teamWorkflow=s=>s.workflowPolicy==='team-compliance-v2';
export const complianceRequired=s=>workflowActive(s)||teamWorkflow(s);
const staff=(s,id)=>s.staff.find(u=>u.id===id);
export const isMarketing=(s,id)=>staff(s,id)?.accessRole==='Marketing Team'&&!staff(s,id)?.frozen&&!staff(s,id)?.loggedOut;
export function marketingContacts(s,l){const r=(s.referrals||[]).find(r=>r.id===(l?.referralId||l?.studentAccountId)),root=r?.parentAgentId?(s.referrals||[]).find(x=>x.id===r.parentAgentId):r;const id=root?.marketingId||l?.marketingId;return isMarketing(s,id)?[id]:[];}
export const referralCommunicator=(s,actor,l)=>{const u=staff(s,actor);if(!u||u.frozen||u.loggedOut)return false;if(l?.referralId&&(workflowActive(s)||marketingContacts(s,l).length||s.referrals?.some(r=>r.id===l.referralId&&r.marketingId)))return ['Owner','Operations','Relationship Management'].includes(u.accessRole)||marketingContacts(s,l).includes(actor);return !workflowActive(s)||!l?.studentAccountId||['Owner','Operations','Relationship Management'].includes(u.accessRole)||marketingContacts(s,l).includes(actor);};
export function isStatement(d){
 return /^(?:personal statement|statement of purpose|sop|motivation letter)$/i.test(String(d?.category||'').trim())||
 /(?:^|[^a-z])(?:personal[\s_-]*statement|statement[\s_-]*of[\s_-]*purpose|sop)(?:[^a-z]|$)/i.test(d?.name||'');
}
export function isOfferDocument(d){return ['Conditional offer','Unconditional offer'].includes(d?.category);}
export function isApplicationSpecificDocument(d){return isStatement(d)||isOfferDocument(d);}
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
  if(isApplicationSpecificDocument(d))continue;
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
const docs=rows=>(rows||[]).filter(d=>!isOfferDocument(d)).map(({id,category,name,size})=>({id,category,name,size}));
// Snapshot the same effective details as the application editor. Empty optional
// fields and omitted fields are equivalent; a different non-empty value is not.
const scalar=x=>x===''||x===null?undefined:x;
export function reviewedCaseDetails(s,a){
 const l=s.leads.find(l=>l.id===a.leadId)||{};
 return {school:scalar(a.school||l.school),course:scalar(a.course||l.course),program:scalar(a.program),country:scalar(a.country||l.country),qualification:scalar(a.topUpQualification),refusal:scalar(a.refusalHistory||l.refusalHistory),refusalDetails:scalar(a.refusalDetails),note:scalar(a.incompleteDocumentsNote)};
}
export function approvalSnapshot(s,a,v){
 const l=s.leads.find(l=>l.id===a.leadId)||{};
 return JSON.stringify({student:l.name,leadDocuments:docs(l.caseDocuments),documents:docs(a.documents),visaDocuments:docs(v?.documents),...reviewedCaseDetails(s,a)});
}
// Compare equivalent snapshot content, not JSON serialization or file-list order.
const documentFields=['id','category','name','size'];
const documentLists=['leadDocuments','documents','visaDocuments'];
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
function stableReview(snapshot,scalarKeys){
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))throw Error('Invalid review snapshot');
 const result={...snapshot};
 for(const key of scalarKeys)if(result[key]===''||result[key]===null)delete result[key];
 for(const key of documentLists){
  if(!Array.isArray(result[key])||result[key].some(d=>!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!documentFields.includes(k))))throw Error('Invalid document list');
  result[key]=result[key].map(d=>JSON.stringify(canonical(d))).sort();
 }
 return canonical(result);
}
export function snapshotDifferences(s,a,v,stored){
 if(!a||typeof stored!=='string')return null;
 try{
  const keys=Object.keys(reviewedCaseDetails(s,a));
  const prior=stableReview(JSON.parse(stored),keys),current=stableReview(JSON.parse(approvalSnapshot(s,a,v)),keys);
  return [...new Set([...Object.keys(prior),...Object.keys(current)])].filter(k=>JSON.stringify(prior[k])!==JSON.stringify(current[k]));
 }catch{return null;}
}
export function snapshotMatches(s,a,v,stored){return snapshotDifferences(s,a,v,stored)?.length===0;}
const reviewLabels={school:'institution',course:'course',country:'destination',program:'programme',qualification:'qualification route',refusal:'visa refusal history',refusalDetails:'refusal details',note:'admission notes',student:'student identity',leadDocuments:'student documents',documents:'application documents',visaDocuments:'visa documents'};
export function approvalProblem(s,a,v){
 const r=(v||a)?.complianceApproval;
 if(r?.status!=='Approved')return r?.status==='Returned for correction'?'Returned for correction by the reviewer.':'No recorded approval for this case.';
 if(!['Relationship Management','Operations'].includes(staff(s,r.by)?.accessRole))return 'The recorded reviewer is no longer authorised.';
 if(!v&&!reuseValid(s,a))return 'The personal statement or reused document approval needs review.';
 const changed=snapshotDifferences(s,a,v,r.snapshot);
 return changed===null?'The recorded review evidence could not be verified.':changed.length?'Updated since approval: '+changed.map(k=>reviewLabels[k]||'review details').join(', ')+'.':'';
}
export function approvalCurrent(s,a,v){const r=(v||a)?.complianceApproval;return !!(r?.status==='Approved'&&(v||reuseValid(s,a))&&snapshotMatches(s,a,v,r.snapshot)&&['Relationship Management','Operations'].includes(staff(s,r.by)?.accessRole));}
export function assertCompliance(s,a,v){if(complianceRequired(s)&&!approvalCurrent(s,a,v))throw Error('Document compliance approval is required from a Relationship Manager or Operations. '+approvalProblem(s,a,v));}
export function directApplication(s,a){
 return !!(a&&!a.visaId&&!repeatApplication(s,a)&&a.complianceApproval?.status!=='Returned for correction'&&(a.entryOrigin==='direct'||(s.activityLog||[]).some(e=>e.recordId===a.id&&e.action==='Created direct application')));
}
export function assertSubmissionRelease(s,a){if(directApplication(s,a))return;assertCompliance(s,a);if(!workflowActive(s))return;if(!snapshotMatches(s,a,null,a.submissionRelease?.snapshot))throw Error('Marketing must release this approved application to Admissions for submission.');}
export function validateWorkflowChanges(s,n,actor,changes){if(!complianceRequired(s))return;for(const c of changes){
 if(teamWorkflow(s)&&c.key==='leads'){
  const old=s.leads.find(l=>l.id===c.id),a=c.value;
  if(old){
   if(['admissionId','marketingId','applicationAssignedBy','assignedAt','processingAllocationId'].some(k=>JSON.stringify(old[k])!==JSON.stringify(a[k])))throw Error('Use Admissions allocation to change processing assignments.');
   const role=staff(s,actor)?.accessRole;
   if(old.relationshipId!==a.relationshipId&&(!['Owner','Operations'].includes(role)||staff(s,old.relationshipId)?.accessRole==='Marketing Team'))throw Error('Only Owner or Operations may change the supervisory relationship.');
   if(old.staffId!==a.staffId&&admissionOfficer(s,old)?.id!==admissionOfficer(n,a)?.id)throw Error('Allocate or transfer Admissions using the assignment control first.');
  }else if(a.admissionId||a.marketingId||a.applicationAssignedBy||a.processingAllocationId)throw Error('Use the assignment controls after creating the lead.');
 }
 if(workflowActive(s)&&c.key==='leads'){const old=s.leads.find(l=>l.id===c.id);if(old&&['staffId','admissionId','relationshipId','applicationAssignedBy','marketingId'].some(k=>JSON.stringify(old[k])!==JSON.stringify(c.value[k])))throw Error('Use Marketing assignment controls to assign leads.');if(!old&&c.value.staffId!==actor)throw Error('Capture the lead under your account; Marketing assigns it to Admissions.');}if(['applications','visas'].includes(c.key)){const old=s[c.key].find(a=>a.id===c.id),a=c.value;for(const k of ['complianceApproval','submissionRelease','entryOrigin','complianceReviewRequest'])if(JSON.stringify(old?.[k])!==JSON.stringify(a[k]))throw Error('Use the compliance approval and Marketing release controls.');if(c.key==='applications'&&a.status==='Application submitted'&&old?.status!==a.status){if(workflowActive(s)&&n.leads.find(l=>l.id===a.leadId)?.admissionId!==actor)throw Error('Only the Admission Officer assigned by Marketing may submit this application.');assertSubmissionRelease(n,a);}if(c.key==='visas'&&a.status==='Visa Submitted'&&old?.status!==a.status)assertCompliance(n,n.applications.find(x=>x.id===a.appId),a);}}}

// One admissions owner for the student; legacy lead ownership is recognised without rewriting records.
export function admissionOfficer(s,l){
 const valid=(id,roles)=>(s.staff||[]).find(u=>u.id===id&&roles.includes(u.accessRole)&&!u.frozen&&!u.loggedOut&&!u.disabledMenus?.includes('applications'));
 return valid(l?.admissionId,teamWorkflow(s)?['Admission Team','Owner','Operations','Relationship Management',...(l?.processingAllocationId===l?.admissionId?['Marketing Team','Management']:[])]:['Admission Team'])||valid(l?.staffId,['Admission Team']);
}
export function admissionTeamScope(s,actor,l){
 if(!l)return false;
 const u=(s.staff||[]).find(x=>x.id===actor);
 if(!u||u.frozen||u.loggedOut||u.accessRole!=='Relationship Management')return false;
 const ids=[l.staffId,l.relationshipId,l.marketingId,admissionOfficer(s,l)?.id,...marketingContacts(s,l)];
 return ids.some(id=>id&&(id===actor||(s.staff||[]).some(x=>x.id===id&&x.managerId===actor)))||
 (s.visas||[]).some(v=>v.leadId===l.id&&(v.assigneeId===actor||(s.staff||[]).some(x=>x.id===v.assigneeId&&x.managerId===actor)));
}
export function admissionProcessingScope(s,actor,l){
 if(!l)return false;
 const ids=[l.staffId,l.relationshipId,admissionOfficer(s,l)?.id];
 return l.relationshipId===actor||l.staffId===actor||admissionOfficer(s,l)?.id===actor||ids.filter(id=>id!==l.relationshipId).some(id=>id&&(s.staff||[]).some(x=>x.id===id&&x.managerId===actor))||
 (s.visas||[]).some(v=>v.leadId===l.id&&(v.assigneeId===actor||(s.staff||[]).some(x=>x.id===v.assigneeId&&x.managerId===actor)));
}
// Marketing owns referral activation, not global account access or application editing.
export function canActivateReferral(s,actor,r){
 return teamWorkflow(s)&&isMarketing(s,actor)&&!!r&&r.accessRole==='Referral'&&r.accountType!=='student'&&!r.parentAgentId&&!r.frozen&&r.accessStatus==='Pending'&&r.marketingId===actor;
}
export function canAssignAdmissions(s,actor,l,target){
 const u=(s.staff||[]).find(x=>x.id===actor);
 if(!l||!u||u.frozen||u.loggedOut||u.disabledMenus?.includes('applications')&&!(teamWorkflow(s)&&u.accessRole==='Marketing Team'))return false;
 const marketing=u.accessRole==='Marketing Team'&&(teamWorkflow(s)&&l.referralId?marketingContacts(s,l).includes(actor):([l.staffId,l.marketingId,l.relationshipId].includes(actor)||marketingContacts(s,l).includes(actor)));
 // Self-assignment does not expand record visibility or allow staff to take another officer's cases.
 if(teamWorkflow(s)&&(target===actor||target===undefined)){
  const role=u.accessRole,officer=admissionOfficer(s,l);
  if(['Owner','Operations'].includes(role)||role==='Relationship Management'&&admissionProcessingScope(s,actor,l)||role==='Admission Team'&&(!officer||officer.id===actor)&&(l.staffId===actor||l.admissionId===actor))return true;
  if(target===actor&&!marketing)return false;
 }
 if(workflowActive(s)?!marketing:!marketing&&!['Owner','Operations'].includes(u.accessRole)&&!(u.accessRole==='Relationship Management'&&(admissionProcessingScope(s,actor,l)||!admissionOfficer(s,l)&&admissionTeamScope(s,actor,l))))return false;
 if(target===undefined)return true;
 const t=(s.staff||[]).find(x=>x.id===target);
 return !!t&&(teamWorkflow(s)?['Owner','Operations','Management','Relationship Management','Admission Team','Marketing Team'].includes(t.accessRole):t.accessRole==='Admission Team')&&!t.frozen&&!t.loggedOut&&!t.disabledMenus?.includes('applications')&&(u.accessRole!=='Relationship Management'||t.managerId===actor);
}
export function hasOpenAdmissionsCase(s,l){
 const cases=(s.applications||[]).filter(a=>a.leadId===l?.id);
 return !cases.length||cases.some(a=>!a.historical&&!a.archived&&!a.testRecord&&!a.visaId&&!String(a.id).startsWith('hist26-')&&!['Rejected','Cancelled','Enrolled','Defer'].includes(a.status));
}
export function admissionLabel(s,l){
 const officer=admissionOfficer(s,l);
 return officer?.name||(hasOpenAdmissionsCase(s,l)?'Awaiting Admissions allocation':'No Admissions officer recorded');
}
export function assignAdmissionOwner(s,l,target,actor,at){
 const t=(s.staff||[]).find(x=>x.id===target);
 if(!canAssignAdmissions(s,actor,l,target))throw Error('Choose an active processing officer within your assignment authority.');
 const own=(s.staff||[]).find(x=>x.id===l.staffId);
 // Retain the lead counsellor or Marketing contact. Transfer previous Admissions ownership.
 if(!own)l.staffId=t.id;
 l.admissionId=t.id;l.processingAllocationId=t.id;
 const m=(s.staff||[]).find(x=>x.id===l.relationshipId);
 if(!m&&t.accessRole==='Admission Team')l.relationshipId=t.managerId||l.relationshipId||'';
 l.applicationAssignedBy=actor;l.assignedAt=at;
 return t;
}


