import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {workspaceRoutes,workspaceIntent,workspaceAuthPath,workspacePath,readWorkspaceIntent} from '../public/workspace-return.mjs';

test('all CRM app-link routes preserve role and destination through authentication and MFA',()=>{
 for(const portal of ['staff','admin'])for(const route of workspaceRoutes){
  const path=portal==='staff'?'/staff.html':'/dashboard.html';
  const intent=workspaceIntent(path,'#'+route);
  for(const authPage of ['login','mfa']){
   const target=new URL(workspaceAuthPath(authPage,intent),'https://fixture.invalid');
   assert.equal(target.pathname,authPage==='login'?'/index.html':'/mfa.html');
   const resumed=readWorkspaceIntent(target.search);
   assert.deepEqual(resumed,{portal,route});assert.equal(workspacePath(resumed.portal,resumed.route),path+'#'+route);
  }
 }
});
test('invalid and malicious destinations fall back to a fixed internal dashboard',()=>{
 for(const name of ['https://evil.invalid','//evil.invalid','javascript:alert(1)','../logout','applications?x=1','applications#x','%2f%2fevil.invalid','']){
  const params=new URLSearchParams({portal:'https://evil.invalid',route:name});
  const intent=readWorkspaceIntent(params.toString());
  assert.deepEqual(intent,{portal:'admin',route:'dashboard'});
  assert.equal(workspacePath(intent.portal,intent.route),'/dashboard.html#dashboard');
 }
});
test('web and both native shells maintain the same allowlisted deep-link routes',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const windows=read('native/windows/Program.cs'),android=read('native/android/app/src/main/java/com/grynindex/crm/MainActivity.java');
 for(const route of workspaceRoutes){assert.ok(windows.includes('"'+route+'"'));assert.ok(android.includes('"'+route+'"'));}
 assert.match(read('public/open-crm.mjs'),/readWorkspaceIntent/);
 assert.match(read('public/portal.mjs'),/workspaceAuthPath\('login',workspaceIntent\(location.pathname,location.hash\)\)/);
 assert.match(read('public/mfa.mjs'),/workspacePath\(intent.portal,intent.route\)/);
 assert.match(read('public/index.html'),/mfa\.html\?[^;]+URLSearchParams/);
});
