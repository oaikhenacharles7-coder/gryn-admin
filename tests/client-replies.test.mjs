import test from 'node:test';
import assert from 'node:assert/strict';
import {responseReport,serviceDesk} from '../public/client-replies.mjs';
test('group unanswered messages, ignore internal notes and unrelated chats',()=>{
 const t=Date.parse('2026-12-15T08:00:00Z'),m=(from,n)=>({from,at:new Date(t+n*60000).toISOString()});
 const c={id:'1',subject:'<script>',kind:'referral',caseExternalId:'c',messages:[m('c',0),m('c',3),m('s',5),m('c',8),{...m('s',9),internal:true},m('unknown',10)]};
 const s={staff:[{id:'s',name:'Staff'}],conversations:[c,{...c,kind:'internal'}]};
 const r=responseReport(s,t+600000);
 assert.equal(r.answered.length,1);assert.equal(r.answered[0].elapsed,300000);assert.equal(r.waiting.length,1);assert.equal(r.waiting[0].elapsed,120000);
 assert.ok(!serviceDesk(s).includes('<script>'));
});