import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingReviewApps,reviewQueue} from '../public/quality-queue.mjs';
import {renderFocusNavigation,renderNavigation} from '../public/workspace-design.mjs';
import {approvalSnapshot} from '../public/workflow-policy.mjs';
test('queue count and rendered rows share eligibility; approvals and closed records excluded',()=>{
 const cases=['pending','approved','closed','historical','direct'].map(id=>({id,leadId:id,status:'In review',documents:[]}));
 const state={staff:[{id:'reviewer',accessRole:'Operations'}],leads:cases.map(a=>({id:a.leadId,name:a.id,applicationId:a.id})),applications:cases,workflowPolicy:'team-compliance-v2'};
 cases[1].complianceApproval={status:'Approved',by:'reviewer',snapshot:approvalSnapshot(state,cases[1])};cases[2].status='Cancelled';cases[3].historical=true;cases[4].entryOrigin='direct';
 assert.deepEqual(pendingReviewApps(state,cases).map(a=>a.id),['pending']);assert.match(reviewQueue(state,cases),/quality review · 1/);
 assert.deepEqual(pendingReviewApps(state,[]),[]);
});
test('authorized compliance menu badge is visible on focused and regular navigation, hidden at zero or without permission',()=>{
 const nav=[['compliance','Compliance','✓']],counts={compliance:3};
 for(const html of [renderNavigation(nav,['compliance'],'dashboard','staff',counts),renderFocusNavigation(nav,['compliance'],'dashboard','staff',false,counts)])assert.match(html,/3 pending compliance reviews/);
 assert.doesNotMatch(renderFocusNavigation(nav,[],'dashboard','staff',false,counts),/pending compliance reviews/);
 assert.doesNotMatch(renderNavigation(nav,['compliance'],'dashboard','staff',{compliance:0}),/pending compliance reviews/);
});
