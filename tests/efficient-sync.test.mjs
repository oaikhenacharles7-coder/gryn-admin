import test from 'node:test';
import assert from 'node:assert/strict';
import {interval,unpack,lowData} from '../public/sync-view.mjs';
import {changesBetween} from '../public/state-sync.mjs';
import {matchingSubmission,casePriorities} from '../public/case-priorities.mjs';

test('reconstruct scoped changes including truncation, removal and new data without mutating previous state',()=>{
 const base={leads:[{id:'one'},{id:'two'},{id:'three'}],role:'owner',privateField:'old',tasks:[]};
 const state=unpack({patch:{shape:[['leads',2],['role',-1],['tasks',1]],changed:[['leads',1,[{id:'other'}]],['role',-1,'staff'],['tasks',0,[{id:'task'}]]]}},base);
 assert.deepEqual(state,{leads:[{id:'one'},{id:'other'}],role:'staff',tasks:[{id:'task'}]});
 state.leads[0].id='changed';assert.equal(base.leads[0].id,'one');assert.equal(base.leads.length,3);
 assert.throws(()=>unpack({patch:{shape:[['__proto__',-1]],changed:[]}},base));
});
test('polling intervals respond to idle, slow networks, chat and retries',()=>{
 assert.equal(interval('normal','dashboard',false,0),15000);
 assert.equal(interval('normal','chat',false,0),8000);
 assert.equal(interval('low','dashboard',false,0),45000);
 assert.equal(interval('low','dashboard',true,0),90000);
 assert.equal(interval('normal','dashboard',false,9),120000);
});
test('identify only changed records among 10000 including simultaneous presence',()=>{
 const base={leads:Array.from({length:10000},(_,i)=>({id:String(i),name:'test'}))};
 const state=structuredClone(base);state.leads[4999].name='revised';state.presence={a:{menu:'applications'}};
 assert.deepEqual(changesBetween(base,state).map(x=>x.id),['4999','a']);
});
test('match a separate active submission only for the same case and intake',()=>{
 const a={id:'1',leadId:'l',school:'Academic College',course:'Business',intake:'May',intakeYear:'2027',status:'Application submitted'};
 const b={...a,id:'2'};
 assert.equal(matchingSubmission([a],b,{school:' academic  College '}),a);
 assert.equal(matchingSubmission([a],b,{intakeYear:'2028'}),undefined);
 assert.equal(matchingSubmission([a],{...b,leadId:'z'},{}),undefined);
 assert.equal(matchingSubmission([a],a,{}),undefined);
});
test('priority queue respects access, active cases and existing follow-up dates',()=>{
 const leads=new Map([['l',{name:'Test',caseFollowups:[{dueAt:'2026-01-01',appId:'2',status:'Open'}]}]]);
 const app={id:'1',leadId:'l',status:'Application submitted'};
 const cases=[app,{...app,id:'2'},{...app,id:'3',archived:true},{...app,id:'4',leadId:'hidden'},{...app,id:'5',status:'Cancelled'},{...app,id:'6',status:'Deposit paid',country:'UK'}];
 const rows=casePriorities(cases,leads,Date.parse('2026-04-01'));
 assert.deepEqual(rows.map(x=>x.app.id),['2','1','6']);
 assert.match(rows[2].task,/CAS/);
});
