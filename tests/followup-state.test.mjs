import test from 'node:test';
import assert from 'node:assert/strict';
import {followupState} from '../public/followup-state.mjs';
test('closing one application rebalances overdue work without changing history or siblings',()=>{
  const apps=[{id:'a',status:'Application submitted'},{id:'b',status:'In review'}];
  const dueAt='2026-12-01T09:00:00Z';
  const rows=[{appId:'a',status:'Open',dueAt},{appId:'b',status:'Open',dueAt},{appId:'',status:'Open',dueAt},{appId:'a',status:'Completed',dueAt},{appId:'b',status:'Open',dueAt:'2027-01-01T00:00:00Z'}];
  const original=structuredClone(rows);
  const state=()=>followupState(apps,Date.parse('2026-12-16T12:00:00Z'));
  assert.equal(rows.filter(state().overdue).length,3);
  for(const status of ['Rejected','Cancelled','Canceled',' rejected ']){
    apps[0].status=status;
    const view=state();
    assert.deepEqual(rows.filter(view.overdue).map(f=>f.appId),['b','']);
    assert.equal(rows.filter(view.open).length,3);
    assert.match(view.label(rows[0]),/^Closed/);
    assert.equal(view.label(rows[3]),'Completed');
  }
  apps[0].status='In review';
  assert.equal(rows.filter(state().overdue).length,3);
  assert.deepEqual(rows,original);
});
import {executiveDashboard} from '../public/executive-dashboard.mjs';
test('management attention and admissions overview recalculate on status change',()=>{
 const dueAt='2026-12-10T12:00:00Z', day='2026-12-16';
 const leads=[{id:'L',name:'Sample',staffId:'owner',createdAt:dueAt,caseFollowups:['a','b'].map(appId=>({appId,dueAt,status:'Open'}))}];
 const apps=['a','b'].map(id=>({id,leadId:'L',submittedAt:dueAt,status:'Application submitted'}));
 const state={staff:[{id:'owner',accessRole:'Owner',name:'Demo'}],applications:apps,leads,tasks:[]};
 const render=()=>executiveDashboard({state,actor:'owner',metrics:{leads,apps},allowed:['leads','applications'],period:'month',day},Date.parse(day+'T12:00:00Z'));
 function check(count){
  const html=render().replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  assert.match(html,new RegExp('Overdue student follow-ups[^0-9]*'+count));
  assert.match(html,new RegExp('Overdue follow-ups[^0-9]*'+count));
 }
 check(2);apps[0].status='Rejected';check(1);apps[1].status='Cancelled';check(0);
});
