import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,devices} from 'playwright';
import {expect} from '@playwright/test';
import {makeFixture,credentials,origin} from './fixture.mjs';
const fixture=makeFixture();
await new Promise(r=>fixture.server.listen(8765,r));
const browser=await chromium.launch({headless:true});
const errors=[];
async function cleanContext(options={}){
 const c=await browser.newContext({serviceWorkers:'block',...options});
 const p=await c.newPage();
 p.on('pageerror',e=>{errors.push(e.message);console.error('QA page error:',e.message)});
 return {c,p};
}
async function staff(email,portal){
 const {c,p}=await cleanContext();
 await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin?r.continue():r.abort()});
 await p.goto(origin+'/index.html?portal='+portal+'&route=settings',{waitUntil:'domcontentloaded'});
 await expect(p.locator('#email')).toBeVisible({timeout:30000});
 await p.locator('#email').fill(email);await p.locator('#password').fill(credentials.password);
 await p.locator('dialog form').evaluate(f=>f.requestSubmit());
 await expect(p.locator('#rolecaption')).toContainText(email===credentials.one?'QA Owner':email===credentials.two?'QA Operations':'QA Admissions',{timeout:45000});
 const settings=p.locator('#nav [data-route=settings]');
 const menu=p.locator('#nav details.focus-all-tools');
 if((await menu.count())&&(await menu.getAttribute('open'))===null)await menu.locator('summary').click();
 if(email!==credentials.admission){await expect(settings).toBeVisible({timeout:10000});await settings.click();}
 else if(await settings.count()&&await settings.isVisible())await settings.click();
 return {c,p};
}
const portal='https://gryn-agent-student.vercel.app';
const externalFixtures=JSON.parse(fs.readFileSync(new URL('./agent-student-browser-fixtures.json',import.meta.url)));
async function external(actor,mobile){
 const {c,p}=await cleanContext(mobile?{...devices['Pixel 7']}:{viewport:{width:1360,height:850}});
 let signed=false;const state=structuredClone(externalFixtures[actor]),other=actor==='agent'?'student':'agent',thread=state.conversations[0].id;
 const apiCalls=[];
 await c.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),method=request.method();
   if(url.origin!==portal)return route.abort();
   if(!url.pathname.startsWith('/api/'))return ['GET','HEAD'].includes(method)?route.continue():route.abort();
   const path=url.pathname,body=method==='POST'?request.postDataJSON():null;
   const answer=(status,json)=>route.fulfill({status,contentType:'application/json',headers:{'Cache-Control':'no-store'},body:JSON.stringify(json)});
   apiCalls.push(path);
   if(path==='/api/crm/login'){
     signed=body?.email==='qa-'+actor+'@example.invalid'&&body?.password==='QA-local-only';
     return answer(signed?200:401,signed?{actor,role:'Referral'}:{error:'Invalid synthetic credentials'});
   }
   if(!signed)return answer(401,{error:'Sign in to QA'});
   if(path==='/api/crm/state')return answer(200,state);
   if(path==='/api/crm/logout'){signed=false;return answer(200,{ok:true})}
   if(path==='/api/crm/live-ticket')return answer(503,{error:'No provider in isolated QA'});
   if(path==='/api/crm/study-fx')return answer(200,{source:'QA fixture',asOf:Date.now(),expires:Date.now()+3600000,rates:{GBP:1.2}});
   if(path==='/api/crm/portal-push')return answer(200,{enabled:false});
   if(path==='/api/crm/school-enquiries')return answer(200,{enquiries:[],schools:[]});
   if(path==='/api/crm/action'){
     if(body.action==='ackBroadcast'){
       const n=state.notifications.find(n=>n.id===body.id&&n.requiresAck);if(!n)return answer(403,{error:'Denied'});
       n.read=true;n.acknowledgedAt=new Date().toISOString();
     }else if(body.action==='send'){
       if(body.threadId!==thread)return answer(403,{error:'Denied'});
       state.conversations[0].messages.push({id:'qa-response-'+actor,from:actor,body:body.body,files:[],at:new Date().toISOString()});
       for(const n of state.notifications.filter(n=>n.recordId===thread)){n.read=true;n.respondedAt=new Date().toISOString();}
     }else return answer(403,{error:'Read-only fixture for other actions'});
     state.version++;return answer(200,{ok:true,version:state.version});
   }
   return answer(404,{error:'Not enabled in isolated QA'});
 });
 await p.goto(portal+'/',{waitUntil:'domcontentloaded'});
 await expect(p.locator('form[data-kind=login]')).toBeVisible({timeout:30000});
 await p.locator('[name=email]').fill('qa-'+actor+'@example.invalid');await p.locator('[name=password]').fill('QA-local-only');
 await p.locator('form[data-kind=login]').evaluate(f=>f.requestSubmit());
 await expect(p.locator('#logout')).toBeVisible({timeout:30000});
 await expect(p).toHaveTitle(new RegExp(actor==='agent'?'Agent Portal':'Student Portal'));
 await expect(p.locator('#view')).toContainText('QA-'+actor.toUpperCase()+'-1');
 await expect(p.locator('#view')).not.toContainText('QA-'+other.toUpperCase()+'-1');
 const broadcast=p.locator('#persistentAttention [data-ack-broadcast]');await expect(broadcast).toBeVisible();
 await broadcast.evaluate(e=>e.click());await expect(p.locator('#persistentAttention [data-ack-broadcast]')).toHaveCount(0);
 const reply=p.locator('#persistentAttention [data-open-required]');await expect(reply).toBeVisible();await reply.evaluate(e=>e.click());
 const dialog=p.locator('[data-chat-popout]');await expect(dialog).toBeVisible();
 await dialog.locator('textarea[name=body]').fill('QA reply '+actor);await dialog.locator('form[data-kind=send]').evaluate(f=>f.requestSubmit());
 await expect(dialog).toContainText('QA reply '+actor,{timeout:20000});await expect(p.locator('#persistentAttention [data-open-required]')).toHaveCount(0);
 await dialog.locator('[data-close-chat]').evaluate(e=>e.click());
 await p.locator('[data-page=payments]').first().evaluate(e=>e.click());
 const selector=p.locator('form[data-kind=externalPayment] select[name=appId]');await expect(selector).toBeVisible();
 const options=await selector.locator('option').evaluateAll(e=>e.map(x=>x.value));
 assert(options.includes(state.cases[0].applications[0].id));assert(!options.includes(externalFixtures[other].cases[0].applications[0].id));
 await p.locator('#logout').evaluate(e=>e.click());await expect(p.locator('form[data-kind=login]')).toBeVisible({timeout:20000});
 assert.equal(signed,false);assert(apiCalls.includes('/api/crm/login'));assert(apiCalls.includes('/api/crm/action'));assert(apiCalls.includes('/api/crm/logout'));
 console.log('QA PASS Agent/Student portal: '+actor+' authenticated UI, scoped case, broadcast, reply alert clears, own payment choices and logout ('+(mobile?'Android-sized mobile viewport':'desktop browser')+'); all CRM API requests intercepted, none forwarded.');
 await c.close();
}
try{
 const before=fixture.status();
 for(const [email,portalMode] of [[credentials.one,'admin'],[credentials.two,'admin']]){
   const {c,p}=await staff(email,portalMode);
   const panel=p.locator('#centralSystemHealth');await expect(panel).toBeVisible({timeout:15000});
   await panel.getByRole('button',{name:'Check system status'}).click();
   await expect(panel).toContainText('Healthy');await expect(panel).toContainText('Not configured');await expect(panel).toContainText('Configured · not live-tested');
   await c.close();
 }
 const user=await staff(credentials.admission,'staff');
 await expect(user.p.locator('#centralSystemHealth')).toHaveCount(0);
 const status=await user.p.evaluate(async()=> (await fetch('/api/gryn/system-health')).status);assert.equal(status,403);
 await user.c.close();
 assert.equal(fixture.status().commits,before.commits);console.log('QA PASS Health Centre browser: Owner/Operations, denied staff, evidence and safe status labels, zero fixture commits.');
 await external('agent',false);await external('student',true);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('QA COMPLETE: all isolated interface scenarios passed with zero uncaught page exceptions.');
}finally{await browser.close();await new Promise(r=>fixture.server.close(r));}
