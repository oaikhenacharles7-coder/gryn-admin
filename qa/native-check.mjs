import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {chromium,_android} from 'playwright';
import {expect} from '@playwright/test';
import {makeFixture,credentials,origin} from './fixture.mjs';
const platform=process.argv[2], fixture=makeFixture();
await new Promise(r=>fixture.server.listen(8765,r));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let native,driver,device,browser,peerContext,peer;
const wait=async(fn,ms=30000)=>{const end=Date.now()+ms;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch{}await delay(250);}throw Error('Timed out waiting for QA condition');};
function report(msg){console.log('QA PASS: '+msg);}
const diagnostics=[];
function monitor(p,name){p.on('pageerror',e=>{diagnostics.push(name+': '+e.message);console.log('PAGE ERROR '+name+': '+e.message);});p.on('dialog',d=>d.accept().catch(()=>{}));return p;}
async function login(p,email,portal){
 await p.goto(origin+'/index.html?portal='+portal+'&route=payments',{waitUntil:'domcontentloaded'});
 await expect(p.locator('#email')).toBeVisible({timeout:30000});
 await p.locator('#email').fill(email);
 await p.locator('#password').fill(credentials.password);
 // Submit the actual login form without Android keyboard/viewport pointer interference.
 if(platform==='android'&&email===credentials.one)await p.locator('dialog form').evaluate(form=>form.requestSubmit());
 else await p.locator('dialog form button[type=submit]').click();
 await expect(p.getByRole('button',{name:'Payment register',exact:true})).toBeVisible({timeout:45000});
 await p.getByRole('button',{name:'Payment register',exact:true}).click();
 await expect(p.locator('#payment-register-search')).toBeVisible({timeout:15000});
}
async function searchAndSelect(p,name,id,ref){
 await p.locator('#content [data-act="newPayment"]').first().click();
 const input=p.getByRole('combobox',{name:/Student application/i}),select=p.locator('#f-appId'),list=p.locator('#payment-student-options'),options=list.getByRole('option');
 await expect(input).toBeVisible();await expect(select).toBeHidden();await expect(input).toHaveCount(1);
 if(await list.isHidden())await p.locator('[data-payment-picker-toggle]').click();await expect(list).toBeVisible();
 await expect(options).toHaveCount(3);
 await expect(options.nth(0)).toContainText('QA Ada Test');await expect(options.nth(1)).toContainText('QA Daniel Test');await expect(options.nth(2)).toContainText('QA Grace Test');
 await expect(select).toHaveValue('');
 await input.fill('not an existing fixture student');await expect(p.locator('[data-payment-student-results]')).toContainText('0 matching');await expect(options).toHaveCount(0);
 await expect(select).toHaveValue('');assert.equal(await input.evaluate(el=>el.form.checkValidity()),false);
 await input.fill(name);await expect(options).toHaveCount(1);await expect(options.first()).toContainText(ref);
 await expect(select).toHaveValue(''); // Must never select a person silently.
 if(p===peer){await input.press('ArrowDown');await input.press('Enter');}else await options.first().click();
 await expect(select).toHaveValue(id);await expect(input).toHaveValue(new RegExp(ref));await expect(list).toBeHidden();
 // Clicking the selector again shows the complete list, despite its selected label.
 await p.locator('[data-payment-picker-toggle]').click();await expect(options).toHaveCount(3);await p.locator('[data-payment-picker-toggle]').click();await expect(list).toBeHidden();
 // Form draft restoration must keep the displayed name and submitted ID aligned.
 await select.evaluate(el=>document.dispatchEvent(new CustomEvent('gryn:form-restored',{detail:el.form})));
 await expect(input).toHaveValue(new RegExp(ref));await expect(select).toHaveValue(id);assert.equal(await input.evaluate(el=>el.form.checkValidity()),true);
}
async function saveNew(p){await p.locator('form[data-form="newPayment"] button[type="submit"]').click();await expect(p.locator('form[data-form="payment"]')).toBeVisible({timeout:45000});}
async function fillReceipt(p,amount,reference){
 const f=p.locator('form[data-form="payment"]');
 await f.locator('[name="amount"]').fill(String(amount));
 await f.locator('[name="currency"]').selectOption('NGN');
 await f.locator('[name="paidDate"]').fill('2026-12-28');
 await f.locator('[name="type"]').selectOption('Tuition deposit');
 await f.locator('[name="reference"]').fill(reference);
 await f.locator('[name="notes"]').fill('QA synthetic tuition receipt');
}
async function saveReceipt(p){
 await p.locator('form[data-form="payment"] button[type="submit"]').click();
 await expect(p.locator('form[data-form="payment"]')).not.toBeVisible({timeout:45000});
}
try {
 assert.equal((await fetch(origin+'/api/gryn/state')).status,401);
 assert.equal((await fetch(origin+'/api/gryn/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:credentials.one,password:'wrong'})})).status,401);
 report('unauthenticated state access and incorrect fixture password rejected');
 let first;
 if(platform==='windows'){
  native=spawn(path.resolve('out/windows/GRYN.CRM.exe'),[],{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'},stdio:'inherit'});
  native.on('error',e=>console.error('Windows app launch error:',e.message));native.on('exit',code=>console.log('Windows app exit code:',code));
  await wait(async()=>{const r=await fetch('http://127.0.0.1:9222/json/version');return r.ok},45000);
  driver=await chromium.connectOverCDP('http://127.0.0.1:9222');
  first=await wait(()=>driver.contexts()[0]?.pages()[0],20000);
  await wait(async()=>/GRYNCRM\/1\.0\.2 \(Windows\)/.test(await first.evaluate(()=>navigator.userAgent)) && first.url().startsWith(origin),30000);
 }else if(platform==='windows-browser'){
  driver=await chromium.launch({channel:'msedge',headless:true});const context=await driver.newContext();first=await context.newPage();report('Windows Edge fallback browser (not native WebView2)');
 }else if(platform==='android'){
  execFileSync('adb',['reverse','tcp:8765','tcp:8765'],{stdio:'inherit'});
  execFileSync('adb',['shell','am','start','-W','-n','com.grynindex.crm/.MainActivity'],{stdio:'inherit'});
  [device]=await _android.devices();
  assert(device,'No Android emulator available');
  const webview=await device.webView({pkg:'com.grynindex.crm'}, {timeout:45000});
  first=await webview.page();
  await wait(async()=>/GRYNCRM\/1\.0\.2 \(Android\)/.test(await first.evaluate(()=>navigator.userAgent)),30000);
 }else throw Error('Unknown platform');
 first=monitor(first,'native-'+platform);
 report(platform+' interface launched against the isolated origin');
 browser=await chromium.launch({headless:true});
 peerContext=await browser.newContext();
 peer=monitor(await peerContext.newPage(),'peer');
 // Separate native and browser cookie stores, two independent authenticated users.
 await Promise.all([login(first,credentials.one,'admin'),login(peer,credentials.two,'staff')]);
 assert(fixture.status().sessions.includes('demo-owner')&&fixture.status().sessions.includes('demo-ops'));
 report('two independent fixture staff sessions signed in');
 // Exercise the ordinary dashboard route for the affected admissions role,
 // with an interrupted first authenticated profile request.
 const admissionsContext=await browser.newContext();
 const admissions=monitor(await admissionsContext.newPage(),'admissions');
 await admissions.goto(origin+'/index.html?portal=staff&route=dashboard',{waitUntil:'domcontentloaded'});
 await expect(admissions.locator('#email')).toBeVisible({timeout:30000});
 await admissions.locator('#email').fill(credentials.admission);
 await admissions.locator('#password').fill(credentials.password);
 await admissions.locator('dialog form').evaluate(form=>form.requestSubmit());
 await expect(admissions.locator('#grynBoot')).toHaveCount(0,{timeout:45000});
 await expect(admissions.locator('#title')).toContainText('QA Admissions');
 await expect(admissions.locator('#rolecaption')).toContainText('Admission Team');
 assert(fixture.status().admissionRequests>=2);
 await expect(admissions.locator('#nav [data-route="admin"]')).toHaveCount(0);
 await admissionsContext.close();
 report('Admissions-role dashboard recovers after initial authenticated HTTP 503 and retains role-specific access');

 await Promise.all([searchAndSelect(first,'ada test','app-1','QA-APP-1'),searchAndSelect(peer,'test dan','app-2','QA-APP-2')]);
 report('combined searchable dropdown: complete alphabetical list, no implicit selection, invalid text blocked, exact application ID, touch/pointer and keyboard selection, draft restoration');
 await Promise.all([saveNew(first),saveNew(peer)]);
 let s=fixture.status();assert.equal(s.arrivals,2);assert(s.stale>=1,'Expected at least one stale-revision response');assert.equal(s.state.payments.length,2);
 report('forced overlapping payment creation caused stale revision; both entries saved exactly once');
 await Promise.all([fillReceipt(first,1234.50,'QA-RCPT-A'),fillReceipt(peer,2345.75,'QA-RCPT-B')]);
 await Promise.all([saveReceipt(first),saveReceipt(peer)]);
 s=fixture.status();assert.equal(s.state.payments.length,2);assert.equal(s.state.journals.length,2);
 for(const [appId,amount,reference] of [['app-1',1234.5,'QA-RCPT-A'],['app-2',2345.75,'QA-RCPT-B']]){
  const p=s.state.payments.find(r=>r.appId===appId);assert(p);assert.equal(p.amount,amount);assert.equal(p.reference,reference);assert.equal(p.type,'Tuition deposit');assert.equal(p.status,'Recorded');
  const j=s.state.journals.find(r=>r.sourceId===p.id);assert(j);assert.equal(j.lines.reduce((a,b)=>a+(b.debit||0)-(b.credit||0),0),0);assert(j.lines.some(l=>l.account==='Student funds payable'&&l.credit===Math.round(amount*100)));
 }
 assert.deepEqual(s.state.leads,fixture.initial.leads);assert.deepEqual(s.state.applications,fixture.initial.applications);
 report('both tuition receipts posted independently; balanced liability journals and unchanged student/application data');
 // Re-open from a fresh authoritative state and verify visible register results.
 for(const [p,name] of [[first,'QA Ada'],[peer,'QA Daniel']]){
  await p.reload({waitUntil:'domcontentloaded'});await expect(p.getByRole('button',{name:'Payment register',exact:true})).toBeVisible({timeout:45000});await p.getByRole('button',{name:'Payment register',exact:true}).click();
  await p.locator('#payment-register-search').fill(name);await p.locator('#payment-purpose-filter').selectOption('Tuition deposit');
  await expect(p.locator('#payment-register-results')).toContainText('1 matching receipt');
  await expect(p.locator('#payment-register-results')).toContainText(name);
 }
 report('reloaded register: exact student and tuition deposit filter results');
 // Test the exact new monitoring interface with two authenticated sessions and no production access.
 const openMonitor=async p=>{await p.evaluate(()=>{location.hash='#monitor'});await expect(p.locator('#gxDesk')).toBeVisible({timeout:30000})};
 const card=(p,name)=>p.locator('.gxCard').filter({hasText:name});
 const refresh=async p=>{await p.evaluate(()=>window.dispatchEvent(new Event('focus')))};
 await Promise.all([openMonitor(first),openMonitor(peer)]);
 await wait(()=>fixture.status().presence['demo-owner']&&fixture.status().presence['demo-ops'],30000);
 // A still authenticated native client loses all connection signals.
 fixture.delayConnection('demo-owner',true);
 await refresh(peer);
 await expect(card(peer,'QA Owner').locator('[data-gx-status]')).toHaveAttribute('data-gx-status','Online',{timeout:45000});
 await expect(card(peer,'QA Owner').locator('[data-connection-note]')).toBeVisible({timeout:30000});
 await peer.locator('[data-gx="status"][data-id="Online"]').click();
 await expect(card(peer,'QA Owner')).toBeVisible();
 report('native valid session with stale contact remains in Online filter with confirmation note');
 // Resume ordinary authenticated foreground requests while the dedicated heartbeat is failing.
 const previousContact=fixture.status().presence['demo-owner']?.foregroundAt||0;
 fixture.delayConnection('demo-owner',false);
 await first.locator('#gxFind').click();
 await first.evaluate(()=>window.dispatchEvent(new Event('online')));
 await wait(()=>fixture.status().presence['demo-owner']?.seen>Date.now()-30000&&fixture.status().presence['demo-owner']?.foregroundAt>previousContact,45000);
 await refresh(peer);
 await expect(card(peer,'QA Owner').locator('[data-connection-note]')).toHaveCount(0,{timeout:45000});
 report('native foreground notification request recovers presence even during heartbeat failure');
 fixture.heartbeatOnly('demo-owner',false);
 // The native monitor also shows delayed signed-in browser sessions in Online.
 fixture.delayConnection('demo-ops',true);await first.evaluate(()=>document.activeElement?.blur());await refresh(first);
 await expect(card(first,'QA Operations').locator('[data-gx-status]')).toHaveAttribute('data-gx-status','Online',{timeout:45000});
 await expect(card(first,'QA Operations').locator('[data-connection-note]')).toBeVisible();
 report('native monitoring correctly displays delayed peer connection');
 fixture.delayConnection('demo-ops',false);fixture.heartbeatOnly('demo-ops',false);
 // The shell may hide the original button behind its account menu. Exercise
 // the real signout control's handler, not a direct fixture API call.
 await first.locator('#signout').evaluate(button=>button.click());
 await wait(()=>!fixture.status().sessions.includes('demo-owner'),45000);
 await peer.locator('[data-gx="status"][data-id=""]').click();await refresh(peer);
 await expect(card(peer,'QA Owner').locator('[data-gx-status]')).toHaveAttribute('data-gx-status','Offline',{timeout:45000});
 report('verified logout moves signed-in staff from Online to Offline');

 console.log('QA SUMMARY '+JSON.stringify({platform,isolated:true,authenticatedFixtureSessions:2,fixturePayments:2,balancedJournals:2,overlappingWrites:s.arrivals,staleRevisions:s.stale,commits:s.commits,productionWrites:0,studentApplicationRecordsUnchanged:true}));
} catch(error){
 if(fs.existsSync('qa-webview-diagnostics.txt'))console.error(fs.readFileSync('qa-webview-diagnostics.txt','utf8'));
 console.error('QA FAILURE',error);console.error('QA fixture stats',JSON.stringify({version:fixture.status().version,arrivals:fixture.status().arrivals,commits:fixture.status().commits,stale:fixture.status().stale,diagnostics}));
 if(peer)console.error('peer visible text',await peer.locator('body').innerText().then(x=>x.slice(0,1800)).catch(()=>'(no body)'));
 throw error;
}finally{
 await peerContext?.close().catch(()=>{});await browser?.close().catch(()=>{});await device?.close().catch(()=>{});await driver?.close().catch(()=>{});native?.kill();fixture.server.closeAllConnections();fixture.server.close();
}
