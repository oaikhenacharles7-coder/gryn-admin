import {teamWorkflow,admissionOfficer,canAssignAdmissions} from './workflow-policy.mjs';
import {isApplication} from './application-rules.mjs';
export const openCase=a=>!!a&&!a.historical&&!a.archived&&!a.testRecord&&!a.visaId&&!String(a.id).startsWith('hist26-')&&!['Rejected','Cancelled','Canceled','Enrolled','Defer','Deferred'].includes(a.status);
export function caseForLead(s,l){
 const cases=s.applications.filter(a=>a.leadId===l.id);
 return cases.find(a=>a.id===l.applicationId&&openCase(a))||cases.find(openCase)||cases.find(a=>a.id===l.applicationId)||cases[0];
}
export function pendingAllocations(s,actor,apps,leads=new Map(s.leads.map(l=>[l.id,l]))){
 if(!teamWorkflow(s))return [];
 const pending=new Map();
 for(const a of apps){
  const l=leads.get(a.leadId);
  if(l&&isApplication(a)&&openCase(a)&&!pending.has(l.id)&&!admissionOfficer(s,l)&&canAssignAdmissions(s,actor,l))pending.set(l.id,a);
 }
 return [...pending.values()];
}
