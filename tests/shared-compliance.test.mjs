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
