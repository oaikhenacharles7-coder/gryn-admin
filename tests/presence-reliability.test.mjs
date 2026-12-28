import test from 'node:test';
import assert from 'node:assert/strict';
import {presenceLabel,presenceDetails,connectedStatus} from '../public/staff-monitor.mjs';
const now=2000000,started=1000000;
const base={staff:[{id:'a'}],loginStarts:{a:started},timerEnds:{a:now+360000},workReport:{liveSessions:{a:{started,expires:now+360000}},receivedAt:now,serverTime:now},presence:{a:{seen:now-240000,interaction:now-250000,mode:'Active'}}};
test('valid signed-in session with interrupted heartbeat is grouped with Online',()=>{
 assert.equal(presenceLabel(base,'a',now),'Online');
 assert.equal(presenceDetails(base,'a',now).connection,'delayed');
 assert.ok(connectedStatus(presenceLabel(base,'a',now)));
});
test('verified expired or missing session is offline; stale monitor cannot imply offline',()=>{
 assert.equal(presenceLabel({...base,workReport:{...base.workReport,liveSessions:{}}},'a',now),'Offline');
 assert.equal(presenceLabel({...base,workReport:{...base.workReport,receivedAt:now-140000,liveSessions:{}}},'a',now),'Checking status');
});
test('valid server contact distinguishes active, idle and away',()=>{
 for(const [mode,age,expected] of [['Active',1000,'Active'],['Active',120000,'Online'],['Idle',360000,'Idle'],['Away',300000,'Away']]){
  const s={...base,presence:{a:{seen:now-1000,interaction:now-age,mode}}};
  assert.equal(presenceLabel(s,'a',now),expected);assert.ok(connectedStatus(expected));
 }
});
test('monitor with missing live session data is not proof a user logged out',()=>{
 const s={...base,workReport:{},loginStarts:{},timerEnds:{}};
 assert.equal(presenceLabel(s,'a',now),'Checking status');
});
test('known freeze/logout takes precedence even with recent contact',()=>{
 assert.equal(presenceLabel({...base,staff:[{id:'a',frozen:true}],presence:{a:{seen:now,interaction:now}}},'a',now),'Offline');
});

import {activityClient} from '../public/workspace-client.mjs';
test('device heartbeat retries transient failure without fabricating a fresh interaction',async()=>{
 const sent=[];let t=0;
 const c=activityClient(async(url,req)=>{sent.push(JSON.parse(req.body));return {ok:sent.length===2,status:sent.length===2?200:503}},{now:()=>t,wait:async ms=>{t+=ms}});
 await c.publish({menu:'applications',idleForMs:3000,device:'mobile'});
 assert.equal(sent.length,2);assert.equal(sent[1].idleForMs,4000);
});
test('a new event queued during a failed heartbeat supersedes the stale observation',async()=>{
 const sent=[];let release;
 const c=activityClient(async(url,req)=>{sent.push(JSON.parse(req.body));if(sent.length===1){await new Promise(r=>release=r);return {ok:false,status:503}}return {ok:true,status:200}});
 const old=c.publish({menu:'dashboard',idleForMs:10000});
 await c.publish({menu:'applications',idleForMs:0});release();await old;
 assert.deepEqual(sent.map(v=>v.menu),['dashboard','applications']);
});

test('last known valid session remains online during monitor outage with a clear unconfirmed detail',()=>{
 const s={...base,workReport:{...base.workReport,receivedAt:now-140000}};
 assert.equal(presenceLabel(s,'a',now),'Online');
 assert.equal(presenceDetails(s,'a',now).connection,'delayed');
});
test('newly signed-in session without heartbeat is online, not active',()=>{
 const s={...base,presence:{}};
 assert.equal(presenceLabel(s,'a',now),'Online');
 assert.equal(presenceDetails(s,'a',now).connection,'awaiting');
});
test('expired, revoked and explicitly signed-out accounts are excluded from Online',()=>{
 const expired={...base,workReport:{...base.workReport,liveSessions:{a:{started,expires:now}}}};
 assert.equal(presenceLabel(expired,'a',now),'Offline');
 assert.equal(presenceLabel({...base,staff:[{id:'a',loggedOut:true}],workReport:{...base.workReport,liveSessions:{}}},'a',now),'Offline');
});
