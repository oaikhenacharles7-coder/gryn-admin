import test from 'node:test';
import assert from 'node:assert/strict';
import {caseStatus,verifyCaseStatus} from '../public/case-status-save.mjs';
import {workflowPanel} from '../public/workflow-review.mjs';
import {approvalSnapshot} from '../public/workflow-policy.mjs';
test('submission buttons cannot override selected decisions, and stale responses are detected',()=>{
 for(const [kind,selected,target] of [['app','Rejected','Application submitted'],['app','Cancelled','Application submitted'],['visa','Visa Received','Visa Submitted']]){
  assert.throws(()=>caseStatus(kind,'In review',selected,true),/Save changes/);
  assert.equal(caseStatus(kind,'In review',selected,false),selected);
  assert.equal(caseStatus(kind,'In review',target,true),target);
  const saved={[kind==='app'?'applications':'visas']:[{id:'1',status:selected}]};
  verifyCaseStatus(saved,kind,'1',selected);
  assert.throws(()=>verifyCaseStatus(saved,kind,'1',target),/not confirmed/);
  assert.throws(()=>verifyCaseStatus(saved,kind,'2',target),/not confirmed/);
 }
});
test('separate review and prior approval are visible',()=>{
 const file={id:'d',category:'Passport',name:'passport.pdf',size:12};
 const a={id:'a',leadId:'l',documents:[file]},b={id:'b',leadId:'l',documents:[file],entryOrigin:'direct'};
 const s={workflowPolicy:'team-compliance-v2',staff:[{id:'o',accessRole:'Operations'}],leads:[{id:'l',name:'Synthetic'}],applications:[a,b]};
 a.complianceApproval={by:'o',status:'Approved',snapshot:approvalSnapshot(s,a)};
 assert.match(workflowPanel(s,'o',b),/Upload a separate personal statement/);
 b.documents.push({id:'p',category:'Personal statement'});
 const html=workflowPanel(s,'o',b);
 assert.match(html,/Already approved · Passport/);
 assert.match(html,/Approve personal statement/);
});
