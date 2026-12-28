import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardPage} from '../public/dashboard-page.mjs';
import {migrate,who} from '../public/enterprise.mjs';
import {freshState} from '../public/workflow.mjs';
import {lagosDay} from '../public/dashboard-summary.mjs';
import {liveAttention} from '../public/live-attention.mjs';
import {metrics} from '../public/enterprise.mjs';
const state=migrate(freshState());
Object.assign(state,{referrals:[],audit:[],notices:[],settings:{},visas:[],payments:[],tasks:[],issues:[]});
for(const lead of state.leads){lead.caseFollowups=[];}
for(const a of state.applications){a.proceededAt='2026-11-01T12:00:00Z';a.createdAt='2026-11-01T12:00:00Z';a.updatedAt='2026-11-01T12:00:00Z';}
function page(actor,queue,focus=true){
 const me=()=>who(state,actor);
 return dashboardPage({state,actor,dashboardPeriod:'month',dashboardDate:lagosDay(),addon:{tasksPanel:()=>''},ops:{newsPanel:()=>''},me,isLeadership:()=>['Owner','Operations'].includes(me().accessRole),isHR:()=>me().accessRole==='Management',leadTable:()=>'',myNotices:()=>[],staffName:()=>'',focus,queue});
}
test('workflow-enabled dashboard uses the actual attention queue for each permitted role, instead of treating a boolean as a record',()=>{
 for(const actor of ['demo-owner','demo-ops','demo-rm','staff-1','demo-marketing']){
  const html=page(actor,true,true),queue=liveAttention(state,actor,metrics(state,actor));
  assert(html.includes('Today’s work'),actor);
  assert(html.includes('data-focus-open-queue'),actor);
  assert(new RegExp('class="focus-priority focus-overdue"[^>]*>[\\s\\S]*?<strong>'+queue.followups.length+'</strong>').test(html),actor);
  assert(page(actor,true,false).includes('dashboard-home'),actor);
 }
});
test('dashboard remains renderable with workflow disabled or HR role and does not expose the work-queue control',()=>{
 for(const actor of ['demo-hr','staff-1']){
  const html=page(actor,false,true);assert(html.includes('Today’s work'));assert(!html.includes('data-focus-open-queue'));
 }
});
