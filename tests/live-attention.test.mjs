import test from 'node:test';
import assert from 'node:assert/strict';
import { metrics } from '../public/enterprise.mjs';
import { liveAttention, reviewItem } from '../public/live-attention.mjs';
import { applyChanges, changesBetween } from '../public/state-sync.mjs';

function fixture() {
  return {
    staff:[{id:'owner',accessRole:'Owner'}, {id:'ops',accessRole:'Operations'}, {id:'staff',accessRole:'Admission Team'}],
    leads:[{id:'l',staffId:'owner'}, {id:'hist26-l'}, {id:'l2',staffId:'owner'}],
    applications:[{id:'a',leadId:'l',status:'Application submitted'}, {id:'old',leadId:'hist26-l',status:'Application submitted'},
      {id:'closed',leadId:'l2',status:'Enrolled'}],
    issues:[{id:'i',staffId:'owner'}, {id:'x',staffId:'owner',resolvedAt:'2026-01-01'}],
    audit:[],visas:[],
  };
}
const queue = (s, actor='owner') => liveAttention(s, actor, metrics(s,actor));

test('reviewing one live case attends its lead without submitting, following up or closing other records', () => {
  const state=fixture();
  assert.deepEqual(queue(state).cases.map(a=>a.id), ['a']);
  assert.throws(()=>reviewItem(state,'owner',queue(state),'cases','a',()=>{throw Error('Failed to open');}));
  assert.equal(state.audit.length,0);
  reviewItem(state,'owner',queue(state),'cases','a',()=>{});
  assert.equal(queue(state).cases.length,0);
  assert.deepEqual(queue(state).leads.map(l=>l.id),['l2']);
  assert.equal(state.applications[0].status,'Application submitted');
  assert.equal(state.applications[0].lastFollowUpAt,undefined);
  assert.equal(metrics(state,'owner').pending,1);
  assert.throws(()=>reviewItem(state,'owner',queue(state),'cases','a',()=>{}));
  assert.equal(state.audit.length,1);
});

test('reviewed issues remain unresolved, survive sync and retain separate staff counts', () => {
  const state=fixture();
  const before=structuredClone(state);
  assert.equal(queue(state,'staff').issues.length,0);
  assert.throws(()=>reviewItem(state,'staff',queue(state,'staff'),'issues','i',()=>{}));
  reviewItem(state,'owner',queue(state),'issues','i',()=>{});
  const saved=applyChanges(before,changesBetween(before,state));
  assert.equal(queue(saved).issues.length,1);
  assert.equal(queue(saved).unseen.length,0);
  assert.equal(queue(saved,'ops').unseen.length,1);
  assert.equal(reviewItem(saved,'owner',queue(saved),'issues','i',()=>{}),false);
  saved.issues[0].updatedAt='2999-01-01';
  assert.equal(queue(saved).unseen.length,1);
});

test('pending attention excludes attended active cases until genuine action becomes due; pipeline count stays intact',()=>{
 const state=fixture();state.applications[0].lastWorkedAt='2026-12-23T10:00:00Z';
 assert.equal(metrics(state,'owner').pending,1);
 assert.equal(queue(state).pending.length,0);
 assert.equal(queue(state).cases.length,0);
 state.leads[0].caseFollowups=[{id:'followup',appId:'a',status:'Open',dueAt:'2000-01-01T10:00:00Z'}];
 assert.deepEqual(queue(state).pending.map(a=>a.id),['a']);
 assert.equal(queue(state,'staff').pending.length,0);
 state.leads[0].caseFollowups[0].status='Completed';
 assert.equal(queue(state).pending.length,0);
});

test('pending queue rows open their exact case and show its stage',async()=>{
 const {attentionList}=await import('../public/live-attention.mjs');
 const state=fixture();state.leads[0].name='Synthetic name';
 const markup=attentionList(queue(state),'pending',()=> 'Synthetic staff');
 assert.match(markup,/data-act="openAttentionCase" data-id="a"/);
 assert.match(markup,/Application submitted/);
 assert.doesNotMatch(markup,/data-id="old"|data-id="closed"/);
});
