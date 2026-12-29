import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {chromium,_android} from 'playwright';
import {expect} from '@playwright/test';
import {makeFixture,credentials,origin} from './compliance-fixture.mjs';
const platform=process.argv[2], fixture=makeFixture();
await new Promise(r=>fixture.server.listen(8765,r));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let native,driver,device,browser,peerContext,first;
const wait=async(fn,ms=45000)=>{const end=Date.now()+ms;while(Date.now()<end){try{const value=await fn();if(value)return value}catch{}await pause(250)}throw Error('Timed out waiting for QA condition')};
const report=message=>console.log('QA PASS '+platform+': '+message);
const pageErrors=[];
function monitor(page){page.on('pageerror',error=>{pageErrors.push(error.message);console.error('PAGE ERROR: '+error.message)});page.on('dialog',dialog=>dialog.dismiss().catch(()=>{}));return page}
async function login(page,email,route,portal='staff'){
 await page.goto(origin+'/index.html?portal='+portal+'&route='+route,{waitUntil:'domcontentloaded'});
 await expect(page.locator('#email')).toBeVisible({timeout:30000});
 await page.locator('#email').fill(email);await page.locator('#password').fill(credentials.password);
 await page.locator('dialog form').evaluate(f=>f.requestSubmit());
 await expect(page.locator('#rolecaption')).toContainText(email===credentials.reviewer?'QA Independent Reviewer':email===credentials.operations?'QA Operations':'QA Assigned Officer',{timeout:45000});
 // The sign-in gateway intentionally starts some staff on Today. Use the supported route after authentication.
 await page.evaluate(route=>{document.activeElement?.blur();location.hash='#'+route},route);
 await expect(page.locator('body')).toHaveAttribute('data-page',route,{timeout:15000});
}
async function openVisaReview(page){
 const row=page.locator('[data-cc-case]:visible').filter({hasText:'QA Visa Student'});
 await expect(row).toBeVisible({timeout:15000});await row.getByRole('button',{name:/Review (and decide|decision)/}).click();
 const modal=page.locator('#dialog');await expect(modal).toBeVisible({timeout:20000});await expect(modal.locator('details[data-shared-preview]')).toHaveCount(1);
 return modal;
}
async function preview(page,modal,selector='details[data-shared-preview]'){
 const details=modal.locator(selector).first();await expect(details).toBeVisible();
 if(await details.getAttribute('open')===null)await details.locator('summary').click();
 const preview=details.locator('[data-preview-body]'),canvas=preview.locator('[data-review-pdf-canvas][data-rendered=true]');
 await expect(preview.locator('[data-review-pdf-count]')).toHaveText('Page 1 of 2',{timeout:45000});
 await expect(canvas).toBeVisible({timeout:30000});
 await expect(preview.locator('iframe,embed,object')).toHaveCount(0);
 const nonWhite=c=>{let ctx=c.getContext('2d'),arr=ctx.getImageData(Math.floor(c.width*.2),Math.floor(c.height*.25),Math.max(1,Math.floor(c.width*.6)),Math.max(1,Math.floor(c.height*.6))).data;for(let i=0;i<arr.length;i+=4)if(arr[i]<200&&arr[i+3]>0)return true;return false};
 assert(await canvas.evaluate(nonWhite),'PDF canvas is blank');
 await preview.getByRole('button',{name:'Next page'}).click();
 await expect(preview.locator('[data-review-pdf-count]')).toHaveText('Page 2 of 2',{timeout:30000});assert(await canvas.evaluate(nonWhite),'Second PDF page is blank');
 await preview.getByRole('button',{name:'Previous page'}).click();
 await expect(preview.locator('[data-review-pdf-count]')).toHaveText('Page 1 of 2',{timeout:30000});
 const zoom=preview.getByLabel('PDF zoom');await zoom.selectOption('1.25');
 await expect(canvas).toHaveAttribute('data-rendered','true',{timeout:30000});
 // The original handler must not produce a frame, even after toggling.
 await expect(preview.locator('iframe')).toHaveCount(0);
 report('authenticated two-page PDF rendered as visible nonblank canvas, navigation and zoom work under unchanged CSP');
}
async function setStatus(page,status){await page.locator('[data-cc-select]').selectOption(status);}
async function approve(modal){
 const btn=modal.locator('[data-workflow-action=workflowApprove]');
 await btn.click();await expect(modal.locator('[data-review-feedback]')).toContainText('Confirm that you have reviewed');
 await modal.locator('[data-compliance-checked]').check();await btn.click();await expect(modal).not.toBeVisible({timeout:30000});
}
async function returnDoc(modal,note){
 const btn=modal.locator('[data-workflow-action=workflowReturn]');await btn.click();await expect(modal.locator('[data-review-feedback]')).toContainText('Describe the correction');
 await modal.locator('[data-compliance-note]').fill(note);await btn.click();await expect(modal).not.toBeVisible({timeout:30000});
}
try{
 assert.equal((await fetch(origin+'/api/gryn/files/qa-visa-pdf-001')).status,401);
 if(platform==='windows'){
  native=spawn(path.resolve('out/windows/GRYN.CRM.exe'),[],{env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1'},stdio:'inherit'});
  native.on('error',e=>console.error(e));await wait(async()=>{const r=await fetch('http://127.0.0.1:9222/json/version');return r.ok});
  driver=await chromium.connectOverCDP('http://127.0.0.1:9222');first=await wait(()=>driver.contexts()[0]?.pages()[0]);
  await wait(async()=>/GRYNCRM\/1\.0\.2 \(Windows\)/.test(await first.evaluate(()=>navigator.userAgent))&&first.url().startsWith(origin));
 }else if(platform==='edge'){
  driver=await chromium.launch({channel:'msedge',headless:true});first=await(await driver.newContext({serviceWorkers:'block'})).newPage();
 }else if(platform==='android'){
  execFileSync('adb',['reverse','tcp:8765','tcp:8765'],{stdio:'inherit'});
  execFileSync('adb',['shell','am','start','-W','-n','com.grynindex.crm/.MainActivity'],{stdio:'inherit'});
  // Use the real Android WebView devtools socket directly. The Android Playwright
  // device bridge lost its target while the visible compliance page was rendering.
  const socket=await wait(()=>{const list=execFileSync('adb',['shell','cat','/proc/net/unix'],{encoding:'utf8'});const pid=execFileSync('adb',['shell','pidof','com.grynindex.crm'],{encoding:'utf8'}).trim().split(/\s+/)[0];return list.includes('webview_devtools_remote_'+pid)?'webview_devtools_remote_'+pid:null});
  execFileSync('adb',['forward','tcp:9223','localabstract:'+socket],{stdio:'inherit'});
  await wait(async()=>{const response=await fetch('http://127.0.0.1:9223/json/list');return response.ok&&(await response.json()).some(t=>t.type==='page')});
  // Android WebView has no browser-context download manager. Do not initialize browser defaults.
  driver=await chromium.connectOverCDP('http://127.0.0.1:9223',{noDefaults:true});
  first=await wait(()=>driver.contexts()[0]?.pages()[0]);
  await wait(async()=>/GRYNCRM\/1\.0\.2 \(Android\)/.test(await first.evaluate(()=>navigator.userAgent)));
 }else if(platform==='chromium'){
  driver=await chromium.launch({headless:true});first=await(await driver.newContext({serviceWorkers:'block'})).newPage();
 }else throw Error('Unknown platform');
 monitor(first);if(platform==='edge'||platform==='chromium')await first.context().route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await login(first,credentials.reviewer,'compliance');
 if(platform==='android'){
  console.log('Android layout metrics:',await first.locator('[data-compliance-centre]').evaluate(el=>({width:innerWidth,height:innerHeight,rect:el.getBoundingClientRect().toJSON(),display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,body:document.body.dataset.page})));
 }
 await expect(first.locator('[data-compliance-centre]')).toBeVisible({timeout:30000});
 await expect(first.locator('[data-cc-kind=visa]')).toBeVisible();await first.locator('[data-cc-kind=visa]').click();
 assert.equal(await first.evaluate(async()=>{const r=await fetch('/api/gryn/files/qa-unrelated-pdf-001');return r.status}),403);
 const state=await first.evaluate(async()=>await(await fetch('/api/gryn/state')).json());assert(!state.state.applications.some(a=>a.id==='app-1'),'cross-team application leaked into normal register');
 let modal=await openVisaReview(first);await preview(first,modal);
 // Edge download fallback uses the same restricted authenticated file endpoint.
 if(platform==='edge'||platform==='chromium'){
  const download=first.waitForEvent('download',{timeout:20000});await modal.locator('details[data-shared-preview] button[data-act=doc]').click();assert.equal((await download).suggestedFilename(),'QA visa evidence.pdf');report('authorised cross-team original download');
 }
 await approve(modal);
 assert.equal(fixture.status().state.visas[0].complianceApproval.status,'Approved');assert.equal(fixture.status().state.visas[0].status,'Visa pending');
 await setStatus(first,'Approved');
 modal=await openVisaReview(first);await preview(first,modal);
 await returnDoc(modal,'QA: replace the bank statement');
 await setStatus(first,'Returned for correction');
 await expect(first.locator('[data-cc-case]:visible')).toContainText('QA: replace the bank statement');
 assert(fixture.status().state.notifications.some(n=>n.staffId==='staff-1'&&n.title==='Visa documents returned for correction'));
 report('independent reviewer approved then disapproved the visa, notes and officer alert saved, journey unchanged');
 // Separate staff session uses the ordinary Visa menu to send corrections.
 browser=await chromium.launch({headless:true});peerContext=await browser.newContext({serviceWorkers:'block'});
 await peerContext.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const peer=monitor(await peerContext.newPage());await login(peer,credentials.officer,'visa');
 const visaButton=peer.locator('#content [data-act=visa][data-id=qa-visa-001]').first();await expect(visaButton).toBeVisible({timeout:15000});await visaButton.click();
 const form=peer.locator('#dialog');await expect(form.locator('[data-workflow-action=workflowRequestReview]')).toBeVisible({timeout:15000});
 await form.locator('[data-compliance-checked]').check();await form.locator('[data-compliance-note]').fill('QA corrected the statement');await form.locator('[data-workflow-action=workflowRequestReview]').click();
 await wait(()=>fixture.status().state.visas[0].complianceReviewRequest?.status==='Pending');
 assert.equal(fixture.status().state.visas[0].complianceReviewRequest.note,'QA corrected the statement');
 await first.reload({waitUntil:'domcontentloaded'});await expect(first.locator('[data-compliance-centre]')).toBeVisible({timeout:30000});
 await first.locator('[data-cc-kind=visa]').click();await setStatus(first,'Awaiting review');modal=await openVisaReview(first);
 await preview(first,modal);await approve(modal);
 assert.equal(fixture.status().state.visas[0].complianceApproval.status,'Approved');
 report('assigned officer requested re-review and independent native reviewer reapproved');
 // Another team's application documents also have the corrected viewer and return action.
 await first.locator('[data-cc-kind=applications]').click();await setStatus(first,'Awaiting review');
 const app=first.locator('[data-cc-case]:visible').filter({hasText:'QA Application Student'});
 await expect(app).toBeVisible();await app.getByRole('button',{name:'Review and decide'}).click();
 modal=first.locator('#dialog');await preview(first,modal);await returnDoc(modal,'QA application document correction');
 const final=fixture.status();assert.equal(final.state.applications.find(a=>a.id==='app-3').complianceApproval.status,'Returned for correction');
 assert.deepEqual(final.state.leads,fixture.initial.leads);assert.deepEqual(final.state.payments,fixture.initial.payments);assert.equal(final.state.visas[0].status,fixture.initial.visas[0].status);
 assert(final.fileReads.filter(r=>r.actor==='demo-rm'&&r.id==='qa-visa-pdf-001').length>=3);
 assert.deepEqual(final.actions.map(a=>a.action),['workflowApprove','workflowReturn','workflowRequestReview','workflowApprove','workflowReturn']);
 assert.deepEqual(pageErrors,[]);
 report('application preview and disapproval work; unrelated synthetic records unchanged, no JavaScript errors');
} catch(error){
 console.error(error);
 if(platform==='android')try{console.error('Android application diagnostics:',execFileSync('adb',['logcat','-d','-t','180','AndroidRuntime:E','chromium:E','ActivityManager:W','*:S'],{encoding:'utf8',timeout:10000}))}catch{}
 if(first)try{console.error('QA visible page:',(await first.locator('body').innerText()).slice(0,11000))}catch{}
 try{if(fs.existsSync('qa-webview-diagnostics.txt'))console.error(fs.readFileSync('qa-webview-diagnostics.txt','utf8'))}catch{}
 process.exitCode=1;
} finally{
 try{await peerContext?.close()}catch{}try{await browser?.close()}catch{}try{await driver?.close()}catch{}try{await device?.close()}catch{}if(platform==='android')try{execFileSync('adb',['forward','--remove','tcp:9223'])}catch{}try{native?.kill()}catch{}fixture.server.closeAllConnections();fixture.server.close();
}
