import test from 'node:test';
import assert from 'node:assert/strict';
import {attachmentProblem} from '../public/outbound-size.mjs';
const mb=1048576,file=size=>({size,name:'transcript.pdf'});
test('compose and forward allow high quality files with a bounded total',()=>{
 assert.equal(attachmentProblem([file(10*mb),file(5*mb)]),'');
 assert.match(attachmentProblem([file(10*mb+1)]),/10 MB/);
 assert.match(attachmentProblem([file(10*mb),file(5*mb+1)]),/15 MB/);
 assert.match(attachmentProblem(Array(9).fill(file(10))),/8/);
 assert.equal(attachmentProblem([]),'');
});
