import test from 'node:test';
import assert from 'node:assert/strict';
import {approvalSnapshot,approvalCurrent,assertSubmissionRelease} from '../public/workflow-policy.mjs';
import {workflowPanel} from '../public/workflow-review.mjs';
const fixture=()=>{
 const lead={id:'l',name:'Synthetic student',school:'Synthetic school',course:'Synthetic course',country:'Canada',refusalHistory:'No',staffId:'ao',admissionId:'ao',relationshipId:'rm'};
 const app={id:'a',leadId:'l',status:'In review',program:'Master - taught',documents:[{id:'d',category:'Passport'}]};
 const s={workflowPolicy:'marketing-compliance-v1',staff:[{id:'ao',accessRole:'Admission Team'},{id:'rm',accessRole:'Relationship Management'}],leads:[lead],applications:[app],visas:[]};
 app.complianceApproval={status:'Approved',by:'rm',snapshot:approvalSnapshot(s,app)};
 app.submissionRelease={snapshot:app.complianceApproval.snapshot};
 return {s,lead,app};
};
test('application form can materialise inherited fields without losing compliance or release',()=>{
 const {s,lead,app}=fixture();
 for(const k of ['school','course','country','refusalHistory'])app[k]=lead[k];
 app.refusalDetails='';app.incompleteDocumentsNote='';
 assert.equal(approvalCurrent(s,app),true);
 assert.doesNotThrow(()=>assertSubmissionRelease(s,app));
 assert.match(workflowPanel(s,'ao',app),/Approved · ready for submission/);
});
test('legacy empty optional fields do not make the UI claim a new release is necessary',()=>{
 const {s,app}=fixture();
 const snapshot=JSON.parse(app.submissionRelease.snapshot);snapshot.note='';
 app.submissionRelease.snapshot=JSON.stringify(snapshot);
 assert.match(workflowPanel(s,'ao',app),/Approved · ready for submission/);
});
test('review panel shows the reviewed context and the pending visa alert status',()=>{
 const {s,app}=fixture();
 delete app.program;
 const v={id:'v',leadId:'l',appId:'a',status:'Visa pending',documents:[{id:'visa-file'}],complianceReviewRequest:{reviewers:['rm']}};
 const html=workflowPanel(s,'rm',app,v);
 assert.match(html,/Synthetic course/);
 assert.match(html,/Canada/);
 assert.match(html,/Programme not recorded/);
 assert.match(html,/Visa documents awaiting compliance verification/);
});
