import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewQueue,reviewCount} from '../public/quality-queue.mjs';
test('shared pending reviews are visible without file or decision controls',()=>{
 const state={workflowPolicy:'team-compliance-v2',leads:[],applications:[],staff:[],sharedCompliance:[{reference:'GII-000123',student:'Test <name>',officer:'Team B',course:'Finance',requested:true}]};
 const html=reviewQueue(state,[],true);
 assert.match(html,/GII-000123/);
 assert.match(html,/Test &lt;name&gt;/);
 assert.doesNotMatch(html,/data-act=|No applications currently/);
 assert.equal(reviewCount(state,[]),1);
 delete state.sharedCompliance;
 assert.equal(reviewCount(state,[]),0);
 assert.doesNotMatch(reviewQueue(state,[],true),/GII-000123/);
});
