import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewQueue,reviewFindings} from '../public/quality-queue.mjs';
import {requiredFor} from '../public/application-rules.mjs';
import {approvalSnapshot} from '../public/workflow-policy.mjs';
const state={workflowPolicy:'team-compliance-v2',staff:[{id:'ops',accessRole:'Operations'}],leads:[{id:'l',name:'Applicant'}]};
const app={id:'a',leadId:'l',school:'Example',status:'In review',program:'Foundation',englishRequired:'No',refusalDeclaration:true,refusalHistory:'No',manualRank:'Green'};
app.documents=requiredFor(app).map(category=>({id:category,category}));
test('queue uses visible application records and keeps import, submitted and visa cases out',()=>{
 const cases=[app,{...app,id:'second'},{...app,id:'archive',historical:true},{...app,id:'sent',submittedAt:'2026-12-01'},{...app,id:'visa',visaId:'v'}];
 const html=reviewQueue(state,cases);
 assert.match(html,/review · 2/); assert.doesNotMatch(html,/data-id="(?:archive|sent|visa)"/);
 assert.match(reviewQueue(state,[]),/review · 0/);
 assert.equal(reviewQueue({...state,workflowPolicy:''},cases),'');
});
test('approval clears a complete case and changed or incomplete records return to the queue',()=>{
 const approved={...app,complianceApproval:{by:'ops',status:'Approved',snapshot:approvalSnapshot(state,app)}};
 assert.match(reviewQueue(state,[approved]),/review · 0/);
 assert.match(reviewQueue(state,[{...approved,documents:[]}]),/Missing document: Passport/);
 assert.match(reviewQueue(state,[{...approved,manualRank:'Red',manualNotes:'<correct>'}]),/&lt;correct&gt;/);
 assert.deepEqual(reviewFindings(app),[]);
 assert.ok(reviewFindings({...app,program:'Top-Up'}).some(x=>x.includes('qualification route')));
});

test('returned cases show the reviewer instructions and the review action is restricted to staff reviewers',async()=>{
 const {workflowPanel}=await import('../public/workflow-review.mjs');
 const a={...app,complianceApproval:{status:'Returned for correction',by:'ops',note:'Replace <page 2>'}};
 assert.match(reviewQueue(state,[a]),/Reviewer requested: Replace &lt;page 2&gt;/);
 assert.match(workflowPanel(state,'ops',a),/data-workflow-action="workflowReturn"/);
 assert.doesNotMatch(workflowPanel(state,'admission',a),/data-workflow-action="workflowReturn"/);
 assert.match(workflowPanel(state,'admission',a),/Returned for correction/);
});

test('staff summary counts a submitted application only after its own open deadline passes',async()=>{
 const {staffSummary}=await import('../public/workflow.mjs');
 const now=Date.parse('2026-12-02T11:00Z');
 const action={appId:'submitted',dueAt:'2026-12-02T11:00Z',status:'Open'};
 const s={leads:[{id:'l',staffId:'ad',caseFollowups:[action]}],applications:[{id:'submitted',leadId:'l',status:'Application submitted',createdAt:'2026-10-01'}]};
 assert.equal(staffSummary(s,'ad',now).overdue.length,0);
 assert.equal(staffSummary(s,'ad',now+1).overdue.length,1);
 action.status='Completed';
 assert.equal(staffSummary(s,'ad',now+1).overdue.length,0);
});
