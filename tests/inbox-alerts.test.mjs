import test from 'node:test';
import assert from 'node:assert/strict';
import {advance, watchInbox} from '../public/inbox-alerts.mjs';
const page = (...ids) => ({folder:'inbox',uidValidity:1,messages:ids.map(id=>({uid:Math.abs(id),seen:id<0}))});
test('old unread, repeated checks, read, removal, mailbox reset',()=>{
  let s = advance(null,page(2,1));
  assert.deepEqual(s.pending,[]);
  s = advance(s,page(-5,4,3,2));
  assert.deepEqual(s.pending,[4,3]);
  assert.deepEqual(advance(s,page(-5,4,3,2)),s);
  assert.deepEqual(advance(s,page(-5,-4,3)).pending,[3]);
  assert.deepEqual(advance(s,page(-5)).pending,[]);
  assert.deepEqual(advance(s,{...page(8),uidValidity:2}).pending,[]);
  assert.deepEqual(advance(advance(null,page()),page(1)).pending,[1]);
});
test('connected inbox only, click opens and acknowledges once',async t=>{
  let run, banner, calls=0, opened=0, connected=false, allowed=true;
  const original = globalThis.document;
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document});
  globalThis.document={addEventListener(){},createElement:()=>({
    style:{},setAttribute(){},append(...buttons){this.buttons=buttons},remove(){banner=null}
  }),body:{append(el){banner=el}}};
  t.mock.method(globalThis,'setTimeout',fn=>{run=fn});
  t.mock.method(globalThis,'fetch',async url=>({ok:true,json:async()=>url.endsWith('/status')?
    {connected,networkEnabled:true}:++calls===1?page(1):page(2,1)}));
  watchInbox(()=>allowed,()=>++opened);
  await run(); assert.equal(calls,0);
  connected=true;
  await run(); assert.ok(!banner);
  await run(); assert.match(banner.buttons[0].textContent,/1 new email/);
  banner.buttons[0].onclick(); assert.equal(opened,1);
  await run(); assert.ok(!banner);
  allowed=false; await run(); assert.equal(calls,3);
});