import test from 'node:test';
import assert from 'node:assert/strict';
import {staffSummary,presenceLabel,presenceDetails} from '../public/staff-monitor.mjs';
const date='2026-12-15', now=Date.parse('2026-12-15T10:00:00Z');
test('work belongs to the recorded actor on the Lagos completion date',()=>{
 const s={tasks:[{id:'t',staffId:'b',done:true,day:'2026-12-10'}],applications:[],workReport:{key:'day'+date,mail:[{actor:'a',at:now,kind:'Email opened'}],completions:[{task:'t',actor:'a',completed:'2026-12-14T23:01:00Z'}]}};
 const a=staffSummary(s,'a','day',date,now);
 assert.equal(a.completedInPeriod,1);assert.equal(a.mail.length,1);
 assert.equal(staffSummary(s,'b','day',date,now).completedInPeriod,0);
 s.tasks[0].done=false;assert.equal(staffSummary(s,'a','day',date,now).completedInPeriod,0);
});
test('connected, idle, away, signed-in during interruption, expired',()=>{
 const ping={seen:now,interaction:now,mode:'Active'};
 const s={staff:[{id:'a'}],loginStarts:{a:now-900000},presence:{a:ping},workReport:{liveSessions:{a:{started:now-900000,expires:now+190000}},receivedAt:now}};
 assert.equal(presenceLabel(s,'a',now),'Active');
 ping.interaction-=310000;assert.equal(presenceLabel(s,'a',now),'Idle');
 ping.mode='Away';assert.equal(presenceLabel(s,'a',now),'Away');
 assert.equal(presenceLabel(s,'a',now+80000),'Online');assert.equal(presenceDetails(s,'a',now+80000).connection,'delayed');
 assert.equal(presenceLabel(s,'a',now+190000),'Offline');
});

import {connectedStatus,linkedMonitorLeads} from '../public/staff-monitor.mjs';
test('mobile fresh foreground contact counts as connected; delayed valid sessions remain Online, revoked or expired become Offline',()=>{
 const state={staff:[{id:'a'}],loginStarts:{a:now-900000},timerEnds:{a:now+3600000},presence:{a:{seen:now-1000,interaction:0,device:'Mobile',mode:'Idle'}},workReport:{liveSessions:{a:{started:now-900000,expires:now+3600000}},receivedAt:now}};
 assert.equal(presenceLabel(state,'a',now),'Idle');assert.equal(connectedStatus(presenceLabel(state,'a',now)),true);
 assert.equal(presenceLabel(state,'a',now+80000),'Online');assert.equal(presenceDetails(state,'a',now+80000).connection,'delayed');
 assert.equal(presenceLabel(state,'a',now+130000),'Online');assert.equal(presenceDetails(state,'a',now+130000).connection,'delayed');
 state.workReport.receivedAt=now+180000;assert.equal(presenceLabel(state,'a',now+190000),'Online');
 state.workReport.liveSessions={};assert.equal(presenceLabel(state,'a',now),'Offline');
 state.workReport.liveSessions={a:{started:now-500,expires:now+1000}};assert.equal(presenceLabel(state,'a',now),'Online');assert.equal(presenceDetails(state,'a',now).connection,'awaiting');
 assert.equal(presenceLabel(state,'a',now+1000),'Offline');
});
test('monitoring lead attribution includes marketing and creator, without duplicate rows',()=>{
 const leads=[{id:'1',staffId:'a',marketingId:'a'},{id:'2',createdByStaffId:'a'},{id:'3',admissionId:'a'},{id:'4',relationshipId:'a'},{id:'5',staffId:'b'}];
 assert.deepEqual(linkedMonitorLeads({leads},'a').map(x=>x.id),['1','2','3','4']);
});
