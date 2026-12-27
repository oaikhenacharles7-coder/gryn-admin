import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const portal=readFileSync(new URL('../public/portal.mjs',import.meta.url),'utf8');
const start=portal.indexOf("  if (action === 'securityBackup') {");
const end=portal.indexOf("  if (action === 'passwordReset') {",start);
assert.ok(start>=0&&end>start);
const action=portal.slice(start,end);

// Exercise the real delegated action, with only browser/HTTP boundaries replaced.
function harness(fetch){
  const panel={textContent:'',isConnected:true};
  const button={disabled:false};
  const toasts=[];
  let refreshes=0;
  const scope=vm.createContext({
    fetch,securityBackupPending:false,securityBackupNeedsReview:false,securityBackupMessage:'',
    $:selector=>selector==='#security-backup-status'?panel:selector==='[data-act="securityBackup"]'?button:null,
    toast:text=>toasts.push(text),act:async()=>{refreshes++}
  });
  const invoke=vm.runInContext('(async function(action){'+action+'})',scope);
  return {panel,button,toasts,scope,refreshes:()=>refreshes,run:async()=>{try{await invoke('securityBackup')}catch(e){toasts.push(e.message)}}};
}
const result=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
test('expired owner authentication explains re-sign-in persistently and prevents repeat requests',async()=>{
  let calls=0;
  const h=harness(async()=>{calls++;return result(401,{error:'Please sign out and sign in again before this sensitive action.'})});
  await h.run();
  assert.match(h.panel.textContent,/sign out and sign in again/i);
  assert.equal(h.button.disabled,true);
  await h.run();
  assert.equal(calls,1);
  assert.equal(h.refreshes(),0);
});
test('concurrent clicks make only one backup request and report progress',async()=>{
  let calls=0,release;
  const h=harness(()=>{calls++;return new Promise(r=>{release=r})});
  const first=h.run();
  const second=h.run();
  assert.match(h.panel.textContent,/creating and verifying/i);
  assert.equal(h.button.disabled,true);
  assert.equal(calls,1);
  release(result(200,{backup:{remote:{status:'not-connected'}},verification:{verified:true,files:3}}));
  await Promise.all([first,second]);
  assert.match(h.panel.textContent,/verified.*3 document/i);
  assert.equal(h.refreshes(),1);
});
test('unknown response does not claim success or enable a blind retry',async()=>{
  let calls=0;
  const h=harness(async()=>{calls++;return new Response('Gateway timed out',{status:504})});
  await h.run();
  assert.match(h.panel.textContent,/not confirmed.*check.*backup/i);
  assert.equal(h.button.disabled,true);
  await h.run();
  assert.equal(calls,1);
  assert.equal(h.refreshes(),0);
});
test('a success HTTP status is insufficient without positive verification evidence',async()=>{
  const h=harness(async()=>result(200,{backup:{remote:{status:'not-connected'}},verification:{verified:false,files:3}}));
  await h.run();
  assert.match(h.panel.textContent,/not confirmed/i);
  assert.equal(h.refreshes(),0);
  assert.equal(h.button.disabled,true);
});
