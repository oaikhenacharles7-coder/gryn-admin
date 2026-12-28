import test from 'node:test';
import assert from 'node:assert/strict';
import {isolateSaveLanes,containsHeldLane,heldRecord} from '../public/save-lanes.mjs';
import {calculateExpression,referenceQuote,conversionResult} from '../public/calculation-tools.mjs';
const change=(key,before,patch)=>({key,id:before.id,before,value:{...before,...patch}});
test('a conflicted visa holds its whole linked case but unrelated case and task keep saving',()=>{
 const v={id:'v1',leadId:'l1',status:'Visa pending',notes:'Old'},l={id:'l1',status:'Visa pending'},a={id:'a1',leadId:'l1',status:'Visa pending'},b={id:'a2',leadId:'l2',notes:'Old'},t={id:'task',done:false};
 const remote={visas:[{...v,notes:'Remote'}],leads:[l],applications:[a,b],tasks:[t]};
 const edits=[change('visas',v,{notes:'Local'}),change('leads',l,{status:'Visa Received'}),change('applications',a,{status:'Visa Received'}),change('applications',b,{notes:'Independent'}),change('tasks',t,{done:true})];
 const res=isolateSaveLanes(remote,edits);
 assert.deepEqual(res.held.map(x=>x.id),['v1','l1','a1']);assert.deepEqual(res.ready.map(x=>x.id),['a2','task']);assert.equal(res.conflicts.length,1);
 assert(heldRecord('a1',res.held,remote));assert(!heldRecord('a2',res.held,remote));assert(!containsHeldLane([edits[4]],res.held,remote));
});
test('case payment and journal stay atomic; unrelated case stays independent',()=>{
 const a={id:'a',leadId:'l',notes:'old'},p={id:'p',appId:'a',amount:100},j={id:'j',description:'old'},b={id:'b',leadId:'other',notes:'old'};
 const remote={applications:[a,b],payments:[{...p,amount:200}],journals:[j]};
 const res=isolateSaveLanes(remote,[change('payments',p,{amount:300}),change('journals',j,{description:'posting'}),change('applications',a,{notes:'linked'}),change('applications',b,{notes:'independent'})]);
 assert.deepEqual(res.held.map(x=>x.id),['p','j','a']);assert.deepEqual(res.ready.map(x=>x.id),['b']);
});
test('staff profile conflict does not hold unrelated student or task',()=>{
 const u={id:'u',name:'Old'},a={id:'a',leadId:'l',notes:'Old'},t={id:'task',done:false};
 const remote={staff:[{...u,name:'Remote'}],leads:[{id:'l',staffId:'other'}],applications:[a],tasks:[t]};
 const res=isolateSaveLanes(remote,[change('staff',u,{name:'Local'}),change('applications',a,{notes:'new'}),change('tasks',t,{done:true})]);
 assert.deepEqual(res.held.map(x=>x.id),['u']);assert.deepEqual(res.ready.map(x=>x.id),['a','task']);
});
test('calculator respects precedence, decimals, percentages, brackets and unary minus',()=>{
 assert.equal(calculateExpression('12500 × 35%'),4375);
 assert.equal(calculateExpression('(10 + 2) ÷ 3'),4);
 assert.equal(calculateExpression('0.1+0.2'),0.3);
 assert.equal(calculateExpression('−2*4'),-8);
 assert.throws(()=>calculateExpression('8/0'),/zero/);
 assert.throws(()=>calculateExpression('globalThis.alert(1)'));
});
test('shared reference currency pairs, inversion and same currency',()=>{
 const now=Date.now(),snapshot={rates:{USD:1,GBP:.8,NGN:1600,GHS:12},asOf:now-5000,expires:now+3600000,source:'ExchangeRate-API daily'};
 assert.equal(referenceQuote(snapshot,'GBP','NGN',now).rate,2000);
 assert.equal(referenceQuote(snapshot,'NGN','GBP',now).rate,.0005);
 assert.equal(referenceQuote(null,'NGN','NGN',now).rate,1);
 assert.equal(referenceQuote({...snapshot,asOf:now-27*3600000},'GBP','NGN',now),null);
 assert.equal(referenceQuote(snapshot,'GBP','CAD',now),null);
});
test('conversion separately reports gross, fees and net and rejects unsafe values',()=>{
 assert.deepEqual(conversionResult({amount:'100',quote:{rate:2000},feePercent:2,fixedFee:1000}),{gross:200000,fees:5000,net:195000,rate:2000});
 assert.throws(()=>conversionResult({amount:-1,quote:{rate:2}}));
 assert.throws(()=>conversionResult({amount:1,quote:null}));
 assert.throws(()=>conversionResult({amount:1,quote:{rate:2},fixedFee:3}));
});
