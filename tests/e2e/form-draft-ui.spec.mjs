import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test.use({launchOptions:process.env.GRYN_TEST_CHROMIUM?{executablePath:process.env.GRYN_TEST_CHROMIUM}:{},video:process.env.GRYN_TEST_CHROMIUM?'off':'retain-on-failure'});
const html=`<!doctype html><html><body><main><div id="content"><form data-form="app" data-id="a"><label>Working notes<textarea name="applicationNotes">original</textarea></label><label>Upload document<input name="files" type="file"></label><button type="button" id="complete">Save record</button></form><input id="search" placeholder="Find application"></div></main><dialog id="dialog"><h2 id="dialogtitle"></h2><div id="dialogbody"></div></dialog><script type="module">import {installFormNavigation} from '/form-navigation.mjs';const nav=installFormNavigation({actor:()=> 'fixture',route:()=> 'applications',go:()=>{}});window.nav=nav;nav.decorate();document.querySelector('#complete').onclick=()=>nav.saved(document.querySelector('form'));window.ready=true;</script></body></html>`;
test('confirmed text survives reload without an unsaved-work prompt; explicit save clears the draft',async({page})=>{
 let record={revision:null,fields:[]},writes=0,dialogs=0;
 await page.route('https://crm-fixture.test/**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;
  if(p==='/')return route.fulfill({contentType:'text/html',body:html});
  if(['/form-navigation.mjs','/form-draft-sync.mjs'].includes(p))return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../public'+p,import.meta.url),'utf8')});
  if(p==='/api/gryn/form-drafts'){
   if(req.method()==='POST'){const body=req.postDataJSON();expect(body.revision).toBe(record.revision);record={revision:body.fields.length?String(++writes):null,fields:body.fields};}
   return route.fulfill({json:record});
  }
  return route.fulfill({status:404});
 });
 page.on('dialog',async d=>{dialogs++;await d.accept();});
 await page.goto('https://crm-fixture.test/');
 await page.waitForFunction(()=>window.ready);
 await page.locator('#search').fill('filter only');
 expect(await page.evaluate(()=>window.nav.hasDrafts())).toBe(false);
 await page.getByLabel('Working notes').fill('synthetic working note');
 await expect(page.getByText('Draft saved automatically')).toBeVisible();
 expect(record.fields[0].value).toBe('synthetic working note');
 expect(await page.evaluate(()=>window.nav.hasDrafts())).toBe(false);
 await page.reload();
 await expect(page.getByLabel('Working notes')).toHaveValue('synthetic working note');
 await expect(page.getByText('Draft saved automatically')).toBeVisible();
 expect(dialogs).toBe(0);
 await page.getByLabel('Upload document').setInputFiles({name:'synthetic.txt',mimeType:'text/plain',buffer:Buffer.from('test')});
 expect(await page.evaluate(()=>window.nav.hasDrafts())).toBe(true);
 await page.getByLabel('Upload document').setInputFiles([]);
 await page.getByText('Save record').click();
 await expect.poll(()=>record.fields.length).toBe(0);
 await page.reload();
 await expect(page.getByLabel('Working notes')).toHaveValue('original');
 expect(dialogs).toBe(0);
});
