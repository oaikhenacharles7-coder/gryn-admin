import test from 'node:test';
import assert from 'node:assert/strict';
import {presenceLabel,staffSummary} from '../public/staff-monitor.mjs';
test('presence uses a verified session and separates recent interaction from sign-in',()=>{
 const now=Date.parse('2026-12-02T09:00:00Z'),s={staff:[{id:'a'}],presence:{a:{seen:now,interaction:now-300000}},loginStarts:{a:now-600000},timerEnds:{a:now+600000},workReport:{liveSessions:{a:{started:now-600000,expires:now+600000}},receivedAt:now}};
 assert.equal(presenceLabel(s,'a',now),'Idle');
 assert.equal(presenceLabel(s,'a',now-1),'Online');
 s.presence.a.interaction=now-1000;
 assert.equal(presenceLabel(s,'a',now),'Active');
 assert.equal(presenceLabel(s,'a',now+600000),'Offline');
 delete s.workReport;assert.equal(presenceLabel(s,'a',now),'Checking status');
});
test('December reports include Lagos midnight and attribute completed work to the actor',()=>{
 const s={work:{},tasks:[{staffId:'a',day:'2026-12-01',done:true}],applications:[{submittedBy:'b',submittedAt:'2026-12-01'}],activityLog:[{actorId:'a',at:'2026-11-30T23:00:00Z'},{actorId:'a',at:'2026-11-30T22:59:59Z'}]};
 const r=staffSummary(s,'a','month','2026-12-02');
 assert.equal(r.events.length,1);assert.equal(r.submitted,0);assert.equal(r.done,1);
});
