import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {manifest,packageInstallable,protectInstalledShell} from '../scripts/pwa-assets.mjs';
import {configuration} from '../scripts/build.mjs';

test('only internal app shells gain an installable, role-aware manifest and valid icons',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gryn-app-'));
 try{
  for(const name of ['index.html','dashboard.html','staff.html'])fs.writeFileSync(path.join(tmp,name),'<html><head></head><body></body></html>');
  packageInstallable(tmp);
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'/');
  assert.deepEqual(manifest.shortcuts.map(s=>s.url),['/admin_login','/staff_login']);
  for(const img of manifest.icons){
   const buf=fs.readFileSync(path.join(tmp,img.src));
   assert.equal(buf.subarray(1,4).toString(),'PNG');const size=Number(img.sizes.split('x')[0]);
   assert.equal(buf.readUInt32BE(16),size);assert.equal(buf.readUInt32BE(20),size);
  }
  for(const name of ['index.html','dashboard.html','staff.html']){
   const html=fs.readFileSync(path.join(tmp,name),'utf8');assert.match(html,/rel="manifest"/);assert.match(html,/src="\/gryn-app.mjs"/);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test('private API and social module routes remain blocked from public caching or direct social access',()=>{
 const rules=configuration().routes;
 assert.ok(rules.some(r=>r.src.includes('social-workspace')&&r.status===404));
 assert.ok(rules.some(r=>r.src.includes('webmanifest')&&r.headers?.['Cache-Control']==='no-cache'));
 assert.ok(rules.filter(r=>r.src==='^/api/gryn/(.*)$').every(r=>r.headers['Cache-Control']==='private, no-store'));
});
test('notification worker intercepts only same-origin GET navigations, without caching CRM records',async()=>{
 const handlers={};let offline=true;const origin='https://example.vercel.app';
 vm.runInNewContext(fs.readFileSync(new URL('../public/gryn-push-sw.js',import.meta.url),'utf8'),{
 self:{addEventListener:(name,fn)=>handlers[name]=fn,location:{origin},clients:{}},URL,Response,fetch:async()=>{if(offline)throw Error('offline');return new Response('network');}
 });
 assert.ok(handlers.push);assert.ok(handlers.notificationclick);
 function request(url,method='GET',mode='navigate'){
  let response;handlers.fetch({request:{url,method,mode},respondWith:p=>response=p});return response;
 }
 assert.equal(request(origin+'/api/gryn/state'),undefined);
 assert.equal(request(origin+'/dashboard.html','POST'),undefined);
 assert.equal(request(origin+'/gryn-app.mjs','GET','cors'),undefined);
 assert.equal(request('https://other.test/'),undefined);
 const r=await request(origin+'/dashboard.html');assert.equal(r.status,503);assert.match(await r.text(),/offline/);assert.equal(r.headers.get('Cache-Control'),'no-store');
 offline=false;assert.equal(await (await request(origin+'/staff.html')).text(),'network');
});
test('social routes, navigation shortcuts, permission grants, and feature bundles are unavailable',()=>{
 const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.doesNotMatch(read('public/portal.mjs'),/\['social', 'Social Media'|socialSetup|socialMediaWorkspace/);
 assert.match(read('public/enterprise.mjs'),/k!=='social'/);
 assert.doesNotMatch(read('public/feature-loader.mjs'),/social-workspace|social-setup/);
 assert.doesNotMatch(read('scripts/dashboard-build.mjs'),/social-workspace|social-setup/);
});

test('installed gate redirects browser visits before requesting workspace and allows standalone app',()=>{
 const shell=protectInstalledShell('<html><head><script>window.loaded=true;</script></head><body><script type="module">window.moduleLoaded=true;</script></body></html>');
 for(const installed of [true,false]){
  let redirect='',marked=false;const window={};
  const ctx={window,matchMedia:()=>({matches:installed}),navigator:{standalone:false},document:{documentElement:{setAttribute:()=>marked=true}},location:{replace:v=>redirect=v}};
  for(const [,code] of shell.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g))vm.runInNewContext(code,ctx);
  assert.equal(redirect,installed?'':'/install.html');
  assert.equal(marked,installed);assert.equal(Boolean(window.loaded),installed);assert.equal(Boolean(window.moduleLoaded),installed);
 }
});

test('GII branding is consistent and both installed app releases reach the login shell',()=>{
 assert.equal(manifest.short_name,'GII CRM');
 const shell=protectInstalledShell('<html><head><script>window.loaded=true;</script></head><body></body></html>');
 for(const agent of ['Mozilla/5.0 GRYNCRM/1.0.0 (Windows)','Mozilla/5.0 GRYNCRM/1.0.1 (Windows)','Mozilla/5.0 GRYNCRM/1.0.1 (Android)','Mozilla/5.0']){
  const expected=agent.includes('GRYNCRM/');let redirect='';const window={};
  const ctx={window,matchMedia:()=>({matches:false}),navigator:{standalone:false,userAgent:agent},document:{documentElement:{setAttribute(){}}},location:{replace:v=>redirect=v}};
  for(const [,code] of shell.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g))vm.runInNewContext(code,ctx);
  assert.equal(Boolean(window.loaded),expected);assert.equal(redirect,expected?'':'/install.html');
 }
});
