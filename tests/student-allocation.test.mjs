import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingAllocations,caseForLead} from '../public/student-allocation.mjs';
import {assignAdmissionOwner} from '../public/workflow-policy.mjs';
const fixture=()=>({workflowPolicy:'team-compliance-v2',staff:[{id:'ops',accessRole:'Operations'},{id:'a',accessRole:'Admission Team'},{id:'m',accessRole:'Marketing Team'},{id:'b',accessRole:'Admission Team',frozen:true}],leads:[{id:'l',staffId:'m',referralId:'r',applicationId:'gone'}],applications:[{id:'one',leadId:'l',status:'In review',proceededAt:'2026-12-22'},{id:'two',leadId:'l',status:'Offer received'}]});
test('one row per student, stale application link, assignment clears both views without moving the referral',()=>{
 const s=fixture(),l=s.leads[0];
 assert.equal(caseForLead(s,l).id,'one');
 assert.equal(pendingAllocations(s,'ops',s.applications).length,1);
 assignAdmissionOwner(s,l,'a','ops','2026-12-30');
 assert.equal(pendingAllocations(s,'ops',s.applications).length,0);
 assert.equal(l.staffId,'m');assert.equal(l.referralId,'r');assert.equal(l.admissionId,'a');
});
test('ineligible officers, unrelated users, drafts and terminal cases',()=>{
 const s=fixture(),l=s.leads[0];assert.throws(()=>assignAdmissionOwner(s,l,'b','ops',''));
 assert.equal(pendingAllocations(s,'b',s.applications).length,0);
 delete s.applications[0].proceededAt;s.applications[1].status='Cancelled';
 assert.equal(pendingAllocations(s,'ops',s.applications).length,0);
});
test('completed referral assignments move to officer follow-up only for the confirmed application set',()=>{
 const s=fixture(),l=s.leads[0];Object.assign(l,{referralHistorySharedAt:'2026-12-30',referralHistorySharedBy:'ops',referralSharedApplicationIds:['one','two']});
 const list=(linked=false)=>pendingAllocations(s,'ops',s.applications,undefined,linked);
 assert.equal(list().length,0);assert.equal(list(true).length,1);
 l.referralSharedApplicationIds.pop();assert.equal(list().length,1);assert.equal(list(true).length,0);
 assignAdmissionOwner(s,l,'a','ops','2026-12-30');assert.equal(list().length+list(true).length,0);
});
