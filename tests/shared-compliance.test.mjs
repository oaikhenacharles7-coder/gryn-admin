import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewQueue,reviewCount} from '../public/quality-queue.mjs';
test('shared pending reviews are visible without file or decision controls',()=>{
 const state={workflowPolicy:'team-compliance-v2',leads:[],applications:[],staff:[],sharedCompliance:[{reference:'GII-000123',student:'Test <name>',officer:'Team B',course:'Finance',requested:true}]};
 const html=reviewQueue(state,[],true);
 assert.match(html,/GII-000123/);
 assert.match(html,/Test &lt;name&gt;/);
 assert.doesNotMatch(html,/data-act=|No applications currently/);
 assert.equal(reviewCount(state,[]),1);
 delete state.sharedCompliance;
 assert.equal(reviewCount(state,[]),0);
 assert.doesNotMatch(reviewQueue(state,[],true),/GII-000123/);
});

test('shared pending cases expose a secure review action while old summary entries remain view-only',()=>{
 const s={workflowPolicy:'team-compliance-v2',leads:[],applications:[],staff:[],sharedCompliance:[{id:'qa-application',reference:'GII-000001',student:'QA Student',course:'Education',requested:true},{id:'qa-visa',student:'QA Visa',visa:true}]};
 const html=reviewQueue(s,[],true);
 assert.match(html,/data-act="sharedReview" data-id="qa-application"/);
 assert.match(html,/data-act="sharedReview" data-id="qa-visa"/);
 assert.match(html,/Visa documents/);
 assert.equal(reviewCount(s,[]),2);
 assert.doesNotMatch(html,/data-act="app"|data-act="doc"/);
});

test('shared review panel exposes approval and correction buttons without application editing',async()=>{
 const {workflowPanel}=await import('../public/workflow-review.mjs');
 const a={id:'a',leadId:'l',status:'In review',school:'QA',country:'UK',course:'QA',program:'Master - taught',documents:[{id:'qa',category:'Passport',name:'QA'}]};
 const s={workflowPolicy:'team-compliance-v2',staff:[{id:'reviewer',accessRole:'Relationship Management'}],leads:[{id:'l',name:'QA Student',staffId:'another',applicationId:'a'}],applications:[a],visas:[]};
 const html=workflowPanel(s,'reviewer',a,null,true);
 assert.match(html,/data-workflow-action="workflowApprove"/);
 assert.match(html,/data-workflow-action="workflowReturn"/);
 assert.match(html,/data-review-decision="null"/);
 assert.doesNotMatch(html,/data-workflow-action="workflowRequestReview"/);
 const visible=workflowPanel(s,'reviewer',a);
 assert.match(visible,/data-workflow-action="workflowApprove"/);
 s.staff[0].disabledMenus=['compliance'];
 assert.doesNotMatch(workflowPanel(s,'reviewer',a,null,true),/data-workflow-action="workflowApprove"/);
 s.staff[0].disabledMenus=[];
 s.leads[0].admissionId='reviewer';
 assert.doesNotMatch(workflowPanel(s,'reviewer',a),/data-workflow-action="workflowApprove"/);
});

test('professional compliance centre filters applications, visas, statuses and name / reference searches',async()=>{
 const {filterComplianceQueue}=await import('../public/quality-queue.mjs');
 const rows=[{id:'app',student:'Ana Applicant',reference:'GII-000001',school:'QA College',status:'Awaiting review',documents:3,canReview:true},{id:'visa',visa:true,student:'Vera Applicant',status:'Returned for correction',documents:2,correction:'Correct statement <test>'},{id:'approved',visa:true,student:'Other Student',status:'Approved',canReview:true,documents:5}];
 const state={workflowPolicy:'team-compliance-v2',complianceQueue:rows};
 const html=reviewQueue(state,[],true);
 assert.match(html,/Compliance review centre/);assert.match(html,/Visa documents · 2/);assert.match(html,/Applications · 1/);
 assert.match(html,/Correct statement &lt;test&gt;/);assert.match(html,/data-cc-search/);assert.match(html,/Review decision/);
 assert.equal(reviewCount(state,[]),1);
 assert.deepEqual(filterComplianceQueue(rows,{kind:'visa',status:'Returned for correction'}).map(x=>x.id),['visa']);
 assert.deepEqual(filterComplianceQueue(rows,{search:'gii-000001'}).map(x=>x.id),['app']);
 assert.deepEqual(filterComplianceQueue(rows,{kind:'applications',search:'VERA'}),[]);
});
test('visa panel offers same approve and return controls, preserves visa ID and blocks another decision during corrections',async()=>{
 const {workflowPanel}=await import('../public/workflow-review.mjs');
 const {approvalSnapshot}=await import('../public/workflow-policy.mjs');
 const a={id:'a',leadId:'l',visaId:'v',status:'Visa pending',school:'QA',country:'UK',course:'QA',program:'Master - taught',documents:[]};
 const v={id:'v',appId:'a',leadId:'l',assigneeId:'officer',status:'Visa pending',documents:[{id:'visadoc',category:'Bank statement',name:'QA document'}]};
 const s={workflowPolicy:'team-compliance-v2',staff:[{id:'reviewer',name:'Reviewer',accessRole:'Relationship Management'},{id:'officer',name:'Officer',accessRole:'Admission Team'}],leads:[{id:'l',name:'QA Student',staffId:'officer',admissionId:'officer',applicationId:'a',status:'Visa pending'}],applications:[a],visas:[v]};
 let html=workflowPanel(s,'reviewer',a,v,true);
 assert.match(html,/data-workflow-action="workflowReturn" data-app="a" data-visa="v"/);
 v.complianceApproval={status:'Returned for correction',by:'reviewer',note:'Replace statement',snapshot:approvalSnapshot(s,a,v)};
 html=workflowPanel(s,'reviewer',a,v,true);
 assert.doesNotMatch(html,/data-workflow-action="workflowApprove"|data-workflow-action="workflowReturn"/);
 html=workflowPanel(s,'officer',a,v);assert.match(html,/Request visa re-review/);assert.match(html,/Replace statement/);
 v.complianceReviewRequest={status:'Pending',snapshot:approvalSnapshot(s,a,v),reviewers:['reviewer'],note:'Corrected'};
 html=workflowPanel(s,'reviewer',a,v,true);assert.match(html,/Awaiting re-review/);assert.match(html,/workflowApprove/);assert.match(html,/Corrected/);
});
