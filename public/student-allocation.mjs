import {teamWorkflow,admissionOfficer,canAssignAdmissions} from './workflow-policy.mjs';
import {isApplication} from './application-rules.mjs';
export const openCase=a=>!!a&&!a.historical&&!a.archived&&!a.testRecord&&!a.visaId&&!String(a.id).startsWith('hist26-')&&!['Rejected','Cancelled','Canceled','Enrolled','Defer','Deferred'].includes(a.status);
export function caseForLead(s,l){
 const cases=s.applications.filter(a=>a.leadId===l.id);
 return cases.find(a=>a.id===l.applicationId&&openCase(a))||cases.find(openCase)||cases.find(a=>a.id===l.applicationId)||cases[0];
}
export function pendingAllocations(s,actor,apps,leads=new Map(s.leads.map(l=>[l.id,l])),linked=false){
 if(!teamWorkflow(s))return [];
 const pending=new Map(),confirmed=new Set();
 for(const a of apps){
  const l=leads.get(a.leadId);
  if(l&&isApplication(a)&&openCase(a)&&!admissionOfficer(s,l)&&canAssignAdmissions(s,actor,l)){
   const shared=l.referralId&&l.referralHistorySharedAt&&l.referralHistorySharedBy&&Array.isArray(l.referralSharedApplicationIds)&&l.referralSharedApplicationIds.includes(a.id);
   if(!shared||!pending.has(l.id)){
    pending.set(l.id,a);
    if(shared)confirmed.add(l.id);else confirmed.delete(l.id);
   }
  }
 }
 return [...pending.values()].filter(a=>confirmed.has(a.leadId)===linked);
}
