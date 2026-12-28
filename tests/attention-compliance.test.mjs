import {test} from 'node:test';
import assert from 'node:assert/strict';
import {liveAttention,attentionList,reviewItem} from '../public/live-attention.mjs';
import {approvalSnapshot,approvalCurrent,snapshotMatches,assertSubmissionRelease} from '../public/workflow-policy.mjs';
const now=new Date().toISOString(),past='2020-01-01T00:00:00.000Z';
const lead={id:'lead',name:'QA synthetic',staffId:'admin',applicationId:'a',caseDocuments:[],caseFollowups:[]};
const app={id:'a',leadId:'lead',status:'Application submitted',lastWorkedAt:now,documents:[]};
function fixture(a=app,l=lead){return {workflowPolicy:'team-compliance-v2',staff:[{id:'admin',accessRole:'Operations'}],leads:[structuredClone(l)],applications:[structuredClone(a)],visas:[],issues:[],audit:[],activityLog:[]};}
function queue(s){return liveAttention(s,'admin',{leads:s.leads,apps:s.applications,pendingCases:s.applications});}
test('worked submitted case without a scheduled deadline is not pending',()=>{assert.equal(queue(fixture()).pending.length,0);});
test('genuine overdue work remains until completion; list explains action',()=>{const s=fixture(app,{...lead,caseFollowups:[{id:'f',appId:'a',dueAt:past,status:'Open'}]});const q=queue(s);assert.equal(q.pending.length,1);assert.match(attentionList(q,'pending',()=>''),/Complete follow-up/);s.leads[0].caseFollowups[0].status='Completed';assert.equal(queue(s).pending.length,0);});
test('unattended case is reviewed once',()=>{const s=fixture({...app,lastWorkedAt:undefined});const q=queue(s);assert.equal(q.cases.length,1);assert.equal(reviewItem(s,'admin',q,'cases','a',()=>{}),true);assert.equal(queue(s).pending.length,0);});
test('deferred or terminal cases are absent',()=>{for(const status of ['Defer','Rejected','Cancelled','Enrolled'])assert.equal(queue(fixture({...app,status,lastWorkedAt:undefined})).pending.length,0);});
test('reordering unchanged documents and stored snapshot keys does not invalidate approval',()=>{const s=fixture({...app,status:'In review',school:'Example university',course:'Finance',program:'Master - taught',documents:[{id:'2',name:'B',category:'CV',size:24},{id:'1',name:'A',category:'Passport',size:42}]});const a=s.applications[0];const p=JSON.parse(approvalSnapshot(s,a));a.complianceApproval={status:'Approved',by:'admin',snapshot:JSON.stringify(Object.fromEntries(Object.entries(p).reverse()))};a.documents.reverse();assert.equal(approvalCurrent(s,a),true);assert.doesNotThrow(()=>assertSubmissionRelease(s,a));a.school='Different university';assert.equal(approvalCurrent(s,a),false);});
test('new material data must not inherit a missing historical approval field',()=>{const s=fixture({...app,status:'In review',documents:[{id:'1',name:'A',category:'CV',size:42}]});const a=s.applications[0],snapshot=approvalSnapshot(s,a);assert.equal(snapshotMatches(s,a,null,snapshot),true);a.program='Master - taught';assert.equal(snapshotMatches(s,a,null,snapshot),false);});
