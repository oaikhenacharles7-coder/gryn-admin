import test from 'node:test';
import assert from 'node:assert/strict';
import {requestJSON} from '../public/network-retry.mjs';
const stalled=()=>new Promise(()=>{});
const response=body=>({ok:true,status:200,json:async()=>body});
test('a stalled prefetched promise times out and recovers on a fresh authenticated request',async()=>{
 let calls=0,aborted=false,retries=0;
 const value=await requestJSON('/api/gryn/state?sync=1',undefined,{timeoutMs:20,attempts:2,pause:async()=>{},onRetry:()=>retries++,send:async(_,options)=>{
  calls++;if(calls===1){options.signal.addEventListener('abort',()=>aborted=true);return stalled();}
  return response({actor:'qa-admission',state:{staff:[{id:'qa-admission'}]}});
 }});
 assert.equal(value.actor,'qa-admission');assert.equal(calls,2);assert.equal(retries,1);assert(aborted);
});
test('a stalled JSON body must not leave the authenticated dashboard waiting',async()=>{
 let calls=0;
 const data=await requestJSON('/api/gryn/state?sync=1',undefined,{timeoutMs:20,attempts:2,pause:async()=>{},send:async()=>++calls===1?{ok:true,status:200,json:stalled}:response({ready:true})});
 assert.deepEqual(data,{ready:true});assert.equal(calls,2);
});
test('expired session is not retried and keeps the original 401',async()=>{
 let calls=0;await assert.rejects(requestJSON('/api/gryn/state?sync=1',undefined,{timeoutMs:100,attempts:3,pause:async()=>{},send:async()=>{calls++;return {ok:false,status:401,json:async()=>({error:'Sign in again'})}}}),{status:401});assert.equal(calls,1);
});
test('persistent startup interruption terminates rather than leaving an indefinite request',async()=>{
 let calls=0;await assert.rejects(requestJSON('/api/gryn/state?sync=1',undefined,{timeoutMs:20,attempts:2,pause:async()=>{},send:()=>{calls++;return stalled();}}),{name:'AbortError'});assert.equal(calls,2);
});
