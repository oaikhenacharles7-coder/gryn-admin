import test from 'node:test';
import assert from 'node:assert/strict';
import {admissionOfficer,admissionLabel,admissionTeamScope,canAssignAdmissions,assignAdmissionOwner,validateWorkflowChanges} from '../public/workflow-policy.mjs';
import {visibleLead,canEdit,submitLead,handover} from '../public/enterprise.mjs';
const staff=[{id:'owner',accessRole:'Owner'},{id:'ops',accessRole:'Operations'},{id:'hr',accessRole:'Management'},{id:'rm',accessRole:'Relationship Management'},{id:'rm2',accessRole:'Relationship Management'},{id:'marketing',accessRole:'Marketing Team',managerId:'rm'},{id:'otherMarketing',accessRole:'Marketing Team',managerId:'rm2'},{id:'ad',name:'Admissions A',accessRole:'Admission Team',managerId:'rm'},{id:'ad2',name:'Admissions B',accessRole:'Admission Team',managerId:'rm2'},{id:'frozen',accessRole:'Admission Team',managerId:'rm',frozen:true}];
function setup(){
 const l={id:'l',applicationId:'app',name:'Synthetic student',staffId:'ad',relationshipId:'marketing',marketingId:'marketing',status:'In review'};
 const s={workflowPolicy:'team-compliance-v2',staff:structuredClone(staff),leads:[l],applications:[{id:'app',leadId:'l',status:'In review',documents:[]}],visas:[],audit:[],referrals:[]};
 return {s,l};
}
test('legacy lead owner resolves without changing persisted fields',()=>{
 const {s,l}=setup();
 assert.equal(admissionLabel(s,l),'Admissions A');
 assert.equal(l.admissionId,undefined);
 assert.ok(canEdit(s,'ad','applications',l));assert.ok(canAssignAdmissions(s,'ad',l,'ad'));
 assert.ok(!canEdit(s,'ad2','applications',l));
 assert.ok(visibleLead(s,'marketing',l));
 assert.ok(!canEdit(s,'marketing','applications',l));
 assert.ok(canEdit(s,'marketing','leads',l));
 assert.ok(visibleLead(s,'rm',l));
 assert.ok(canEdit(s,'rm','applications',l));
 assert.ok(!visibleLead(s,'rm2',l));
 assert.ok(!visibleLead(s,'hr',l));
 assert.ok(!canEdit(s,'hr','applications'));
 assert.ok(canEdit(s,'ops','applications',l));
 assert.ok(canEdit(s,'owner','applications',l));
});
test('allocation stays within authority, preserves lead and Marketing contact, transfers processing',()=>{
 const {s,l}=setup();l.staffId='marketing';
 assert.equal(admissionLabel(s,l),'Awaiting Admissions allocation');
 assert.ok(!visibleLead(s,'ad',l));
 assert.ok(canAssignAdmissions(s,'marketing',l,'ad'));
 assert.ok(!canAssignAdmissions(s,'otherMarketing',l,'ad2'));
 assert.ok(!canAssignAdmissions(s,'ad',l,'ad'));
 assert.ok(!canAssignAdmissions(s,'rm',l,'ad2'));
 assert.ok(!canAssignAdmissions(s,'marketing',l,'frozen'));
 assignAdmissionOwner(s,l,'ad','marketing','2026-12-17T00:00:00Z');
 assert.equal(l.staffId,'marketing');assert.equal(l.relationshipId,'marketing');assert.equal(l.admissionId,'ad');
 assert.ok(canEdit(s,'ad','applications',l));
 assignAdmissionOwner(s,l,'ad2','marketing','2026-12-17T01:00:00Z');
 assert.equal(l.admissionId,'ad2');assert.ok(!canEdit(s,'ad','applications',l));assert.ok(canEdit(s,'ad2','applications',l));
 assert.ok(visibleLead(s,'rm2',l));assert.ok(visibleLead(s,'rm',l));assert.ok(!canEdit(s,'rm','applications',l));assert.ok(!canEdit(s,'rm','leads',l));
 assert.throws(()=>assignAdmissionOwner(s,l,'ad','ad2',''),/authority/);
});
test('ordinary sync cannot overwrite the dedicated allocation or relationship',()=>{
 const {s,l}=setup();const n=structuredClone(s);const b=n.leads[0];b.admissionId='ad2';
 assert.throws(()=>validateWorkflowChanges(s,n,'ad',[{key:'leads',id:l.id,value:b}]),/allocation/);
 delete b.admissionId;b.relationshipId='rm2';
 assert.throws(()=>validateWorkflowChanges(s,n,'marketing',[{key:'leads',id:l.id,value:b}]),/supervisory/);
 b.relationshipId=l.relationshipId;b.staffId='ad2';
 assert.throws(()=>validateWorkflowChanges(s,n,'ops',[{key:'leads',id:l.id,value:b}]),/Allocate/);
});
test('explicit valid allocation takes precedence over stale lead ownership',()=>{
 const {s,l}=setup();l.admissionId='ad2';
 assert.equal(admissionOfficer(s,l).id,'ad2');
 assert.ok(visibleLead(s,'ad',l));assert.ok(!canEdit(s,'ad','applications',l));assert.ok(canEdit(s,'ad2','applications',l));
 l.admissionId='frozen';assert.equal(admissionOfficer(s,l).id,'ad');
});

test('CAS routes to the responsible manager, or Operations if no eligible manager exists',()=>{
 const {s,l}=setup();l.staffId='marketing';const a=s.applications[0];l.admissionId='ad';assert.equal(handover(s,a).assigneeId,'rm');
 s.visas=[];delete a.visaId;delete l.admissionId;s.staff.find(u=>u.id==='marketing').managerId='';assert.equal(handover(s,a).assigneeId,'ops');
});

test('closed and historical records do not appear to await allocation',()=>{const {s,l}=setup();l.staffId='marketing';s.applications[0].status='Rejected';assert.equal(admissionLabel(s,l),'No Admissions officer recorded');s.applications[0].status='In review';s.applications[0].historical=true;assert.equal(admissionLabel(s,l),'No Admissions officer recorded');s.applications[0].historical=false;assert.equal(admissionLabel(s,l),'Awaiting Admissions allocation');});

test('authorised self-assignment retains referral and supervisor, denies out-of-scope and blocked accounts',()=>{
 const {s,l}=setup();l.staffId='marketing';
 assert.ok(canAssignAdmissions(s,'owner',l,'owner'));
 assert.ok(canAssignAdmissions(s,'ops',l,'ops'));
 assert.ok(!canAssignAdmissions(s,'marketing',l,'marketing'));
 assert.ok(!canAssignAdmissions(s,'rm2',l,'rm2'));
 assert.ok(!canAssignAdmissions(s,'ad',l,'ad'));
 assignAdmissionOwner(s,l,'owner','owner','2026-12-23T12:00:00Z');
 assert.equal(admissionOfficer(s,l).id,'owner');
 assert.equal(l.staffId,'marketing');
 assert.equal(l.relationshipId,'marketing');
 assert.ok(!canAssignAdmissions(s,'ad',l,'ad'));
 s.staff.find(u=>u.id==='owner').disabledMenus=['applications'];
 assert.ok(!canAssignAdmissions(s,'owner',l,'owner'));
});
