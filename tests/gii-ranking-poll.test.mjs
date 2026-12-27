import test from 'node:test';
import assert from 'node:assert/strict';
import {rankedOptions,pollReviewedRanking} from '../public/school-enquiries.mjs';
const list={id:'list',options:[{schoolName:'A'},{schoolName:'B'}]};
test('only a complete permutation of the same original options is displayed',()=>{
 assert.deepEqual(rankedOptions(list,{status:'ready',shortlistId:'list',ordering:[1,0]}),[list.options[1],list.options[0]]);
 for(const result of [{shortlistId:'other',ordering:[0,1]},{shortlistId:'list',ordering:[0,0]},{shortlistId:'list',ordering:[0,2]}])assert.equal(rankedOptions(list,{status:'ready',...result}),null);
});
test('pending polling then ready does not alter original recommendations',async()=>{
 let calls=0,output;await pollReviewedRanking({list,active:()=>true,wait:async()=>{},load:async()=>++calls===1?{status:'queued'}:{status:'ready',shortlistId:'list',ordering:[1,0]},update:x=>output=x});
 assert.deepEqual(output,[list.options[1],list.options[0]]);assert.equal(list.options[0].schoolName,'A');
});
test('new turn cancels an in-flight response and failure is bounded',async()=>{
 let active=true;await pollReviewedRanking({list,active:()=>active,wait:async()=>{},load:async()=>{active=false;return {status:'ready',shortlistId:'list',ordering:[1,0]}},update:()=>assert.fail('stale update')});
 let output='pending';await pollReviewedRanking({list,active:()=>true,wait:async()=>{},attempts:2,load:async()=>{throw Error('offline')},update:x=>output=x});assert.equal(output,null);
});

test('expired verified drafts are no longer copyable',async()=>{
 const {inquiryCopyCurrent}=await import('../public/school-enquiries.mjs');
 assert.equal(inquiryCopyCurrent('2026-12-26T00:00:00Z',Date.parse('2026-12-27T00:00:00Z')),false);
 assert.equal(inquiryCopyCurrent('2026-12-28T00:00:00Z',Date.parse('2026-12-27T00:00:00Z')),true);
 assert.equal(inquiryCopyCurrent('invalid'),false);
});
