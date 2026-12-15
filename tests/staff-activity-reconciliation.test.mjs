import test from 'node:test';
import assert from 'node:assert/strict';
import {staffSummary,presenceLabel} from '../public/staff-monitor.mjs';
const date='2026-12-15', now=Date.parse('2026-12-15T10:00:00Z');
test('work belongs to the recorded actor on the Lagos completion date',()=>{
 const s={tasks:[{id:'t',staffId:'b',done:true,day:'2026-12-10'}],applications:[],workReport:{key:'day'+date,mail:[{actor:'a',at:now,kind:'Email opened'}],completions:[{task:'t',actor:'a',completed:'2026-12-14T23:01:00Z'}]}};
 const a=staffSummary(s,'a','day',date,now);
 assert.equal(a.completedInPeriod,1);assert.equal(a.mail.length,1);
 assert.equal(staffSummary(s,'b','day',date,now).completedInPeriod,0);
 s.tasks[0].done=false;assert.equal(staffSummary(s,'a','day',date,now).completedInPeriod,0);
});
test('connected, idle, away, interrupted, expired',()=>{
 const ping={seen:now,interaction:now,mode:'Active'};
 const s={staff:[{id:'a'}],loginStarts:{a:now-900000},presence:{a:ping}};
 assert.equal(presenceLabel(s,'a',now),'Active');
 ping.interaction-=310000;assert.equal(presenceLabel(s,'a',now),'Idle');
 ping.mode='Away';assert.equal(presenceLabel(s,'a',now),'Away');
 assert.equal(presenceLabel(s,'a',now+80000),'Reconnecting');
 assert.equal(presenceLabel(s,'a',now+190000),'Offline');
});
