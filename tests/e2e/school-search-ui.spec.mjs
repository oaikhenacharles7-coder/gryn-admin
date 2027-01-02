import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
let server, base;
const fixture = {
  schools: [{ id:'fixture-university', name:'Example University — synthetic fixture', countries:['United Kingdom'],directCountries:['United Kingdom'],sources:[] }],
  shortlists: [], history: []
};
const response = { view:fixture, shortlist:{country:'United Kingdom',course:'MSc Management',notice:'Synthetic test data; not production course evidence.',options:[{
  position:1,schoolName:'Example University — synthetic fixture',route:'Direct',course:'MSc Management',duration:'1 year',tuitionFee:'GBP 15000',
  intake:'2027-09',deposit:'GBP 3000',installmentPlan:'Synthetic test data',englishRequirement:'University to confirm',
  qualificationNeeded:'Bachelor',scholarship:'Not confirmed',applicationDeadline:'2027-06-01',casDeadline:'2027-07-01',depositDeadline:'2027-06-15',
  courseUrl:'https://www.example.edu/management',fit:{label:'Conditional assessment',academic:'Check qualification',budget:'Budget to confirm'},
  sources:[{url:'https://www.example.edu/management',checkedAt:'2026-12-14'}]
}]}};
test.beforeAll(async () => {
  server=createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><title>Gryn Search UI fixture — synthetic</title><main id="schoolEnquiriesWorkspace"></main><script type="module">import {mountEnquiries} from "/school-enquiries.mjs";mountEnquiries(document.getElementById("schoolEnquiriesWorkspace"));</script>');return;}
    if(['/school-enquiries.mjs','/application-rules.mjs'].includes(pathname)){
      res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});res.end(await readFile(new URL('../../public'+pathname,import.meta.url)));return;
    }
    res.writeHead(404);res.end('Not found');
  });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  base='http://127.0.0.1:'+server.address().port;
});
test.afterAll(async()=>{if(server)await new Promise(resolve=>server.close(resolve));});
test.beforeEach(async({page})=>{
  await page.route('**/api/crm/school-enquiries',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().method()==='GET'?fixture:response)}));
});
test('search form renders with optional intake, academic profile and budget', async({page})=>{
 await page.goto(base);
 await expect(page.getByRole('heading',{name:'Smart School Search',exact:true})).toBeVisible();
 await page.locator('[data-open-enquiry]').click();
 await expect(page.locator('[name="intake"]')).toHaveCount(1);
 await expect(page.locator('[name="budget"]')).toHaveCount(1);
 await expect(page.locator('[name="qualification"]')).toBeVisible();
 await expect(page.locator('[name="directOnly"]')).toHaveValue('true');
 await expect(page.getByLabel('Ask GII Bot — additional course research question')).toBeVisible();
 await expect(page.getByText('Guided course research is available. General conversational AI is not yet activated.')).toBeVisible();
});
test('synthetic course search displays source-linked comparison',async({page})=>{
 await page.goto(base);
 await page.locator('[data-open-enquiry]').click();
 await page.locator('[name="course"]').fill('MSc Management');
 await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});
 await page.locator('[name="country"]').selectOption({label:'United Kingdom'});
 await page.locator('[data-enquiry-form] button[type="submit"]').click();
 await expect(page.getByRole('heading',{name:'Compare school options · United Kingdom'})).toBeVisible();
 await expect(page.getByText('Example University — synthetic fixture').first()).toBeVisible();
 await expect(page.locator('.enquiry-course-link a')).toHaveAttribute('href','https://www.example.edu/management');
});
test('no verified matches is explicitly reported, not fabricated',async({page})=>{
 await page.route('**/api/crm/school-enquiries',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().method()==='GET'?fixture:{view:fixture,shortlist:{country:'United Kingdom',course:'MSc Management',notice:'',options:[]}})}));
 await page.goto(base);
 await page.locator('[data-open-enquiry]').click();
 await page.locator('[name="course"]').fill('MSc Management');
 await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});
 await page.locator('[name="country"]').selectOption({label:'United Kingdom'});
 await page.locator('[data-enquiry-form] button[type="submit"]').click();
 await expect(page.getByRole('heading',{name:'No current course match'})).toBeVisible();
});

test('research leads stay separate from published course recommendations',async({page})=>{
 await page.route('**/api/crm/school-enquiries',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().method()==='GET'?fixture:{view:fixture,shortlist:{country:'United Kingdom',course:'MSc Management',notice:'',options:[],researchLeads:[{schoolName:'Example University — synthetic fixture',routeSource:'Directory lists a direct route',status:'Institution research only — course availability, eligibility and recruitment clearance not confirmed',sourceUrl:'https://www.example.edu/'}]}})}));
 await page.goto(base);
 await page.locator('[data-open-enquiry]').click();
 await page.locator('[name="course"]').fill('MSc Management');
 await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});
 await page.locator('[name="country"]').selectOption({label:'United Kingdom'});
 await page.locator('[data-enquiry-form] button[type="submit"]').click();
 await expect(page.getByRole('heading',{name:'No current course match'})).toBeVisible();
 await expect(page.getByRole('heading',{name:/Institutions for further research/})).toBeVisible();
 await expect(page.locator('.enquiry-research-leads a')).toHaveAttribute('href','https://www.example.edu/');
 await expect(page.locator('.smart-compare')).toHaveCount(0);
});

test.describe('mobile browser @mobile',()=>{
 test.use({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 test('search form and results work on a phone-sized viewport',async({page})=>{
  await page.goto(base);
  await page.locator('[data-open-enquiry]').click();
  await expect(page.locator('[data-enquiry-dialog]')).toBeVisible();
  await page.locator('[name="course"]').fill('MSc Management');
  await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});
  await page.locator('[name="country"]').selectOption({label:'United Kingdom'});
  await page.locator('[data-enquiry-form] button[type="submit"]').click();
  await expect(page.getByRole('heading',{name:'Compare school options · United Kingdom'})).toBeVisible();
  await expect(page.locator('.smart-compare')).toBeVisible();
  const sizes=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,body:document.body.scrollWidth,table:document.querySelector('.smart-compare')?.scrollWidth||0}));
  expect(sizes.viewport).toBeGreaterThanOrEqual(350);
  // Wide comparison remains horizontally scrollable inside its own panel.
  expect(sizes.table).toBeGreaterThan(0);
 });
});

 test('instant preliminary email is visible and clearly labelled without a published record',async({page})=>{
 const option={schoolName:'Example University — synthetic fixture',course:'MSc Management',courseUrl:'https://www.example.edu/management',status:'Official course identity checked; outstanding fields awaiting confirmation',provisional:true};
 const draft={version:1,mode:'instant',ready:false,provisional:true,subject:'Preliminary study enquiry',body:'Example University — Deposit: Awaiting confirmation',expiresAt:new Date(Date.now()+86400000).toISOString()};
 await page.route('**/api/crm/school-enquiries',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().method()==='GET'?fixture:{view:fixture,shortlist:{mode:'instant',country:'United Kingdom',course:'MSc Management',options:[option],studentInquiry:draft}})}));
 await page.goto(base);await page.locator('[data-open-enquiry]').click();await page.locator('[name="course"]').fill('MSc Management');await page.locator('[name="nationality"]').selectOption({label:'Nigerian'});await page.locator('[name="country"]').selectOption({label:'United Kingdom'});await page.locator('[data-enquiry-form] button[type="submit"]').click();
 await expect(page.locator('[data-enquiry-results]').getByRole('heading',{name:'Instant Student Enquiry'})).toBeVisible();await expect(page.locator('[data-enquiry-editor]')).toHaveValue(/Deposit: Awaiting confirmation/);await expect(page.locator('[data-inquiry-verification]')).toContainText('Preliminary enquiry');await expect(page.locator('.smart-compare')).toBeVisible();await expect(page.locator('.smart-compare')).toContainText('Research only — confirmation required');
 });

test('guided enquiry carries conversation ID through a follow-up and retains only the copied draft evidence token',async({page,context})=>{
 const calls=[];
 await context.grantPermissions(['clipboard-read','clipboard-write']);
 await page.route('**/api/crm/school-enquiries',async route=>{
  if(route.request().method()==='GET')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)});
  const request=route.request().postDataJSON();calls.push(request);
  const payload=request.action==='retainCopiedInquiry'
   ? {ok:true}
   : calls.length===1
     ? {conversationId:'synthetic-chat-1',nextQuestion:'What is the student’s nationality?'}
     : {conversationId:'synthetic-chat-1',whatsappDraft:'Synthetic reviewed enquiry — staff review required',copyToken:'synthetic-one-use-token'};
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(payload)});
 });
 await page.goto(base);
 await page.locator('[data-chat-message]').fill('MSc Management in UK');
 await page.locator('[data-chat-send]').click();
 await expect(page.getByRole('log')).toContainText('What is the student’s nationality?');
 await page.locator('[data-chat-message]').fill('Ghana — prepare WhatsApp');
 await page.locator('[data-chat-send]').click();
 await expect(page.getByRole('textbox',{name:'Editable WhatsApp draft'})).toHaveValue('Synthetic reviewed enquiry — staff review required');
 await page.getByRole('button',{name:'Copy WhatsApp draft'}).click();
 await expect(page.getByRole('button',{name:'Copied and retained'})).toBeVisible();
 expect(calls[1].conversationId).toBe('synthetic-chat-1');
 expect(calls[2]).toMatchObject({action:'retainCopiedInquiry',conversationId:'synthetic-chat-1',copyToken:'synthetic-one-use-token'});
 expect(calls[2]).not.toHaveProperty('message');
 await page.locator('[data-chat-reset]').click();
 await expect(page.getByRole('log')).toBeEmpty();
});

test('catalogue is shown while optional ranking is pending and copy stays unchanged',async({page})=>{
 const list={id:'synthetic-list',country:'UK',options:[{schoolName:'Alpha',course:'Management'},{schoolName:'Beta',course:'Management'}],studentInquiry:{version:1,ready:true,body:'Alpha then Beta — synthetic',expiresAt:new Date(Date.now()+3600000).toISOString()}};
 await page.route('**/api/crm/school-enquiries',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(route.request().method()==='GET'?fixture:{conversationId:'chat',destinationShortlists:[list],ranking:{id:'synthetic-rank',shortlistId:list.id}})}));
 await page.route('**/api/crm/school-enquiries?rankingId=*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({status:'ready',shortlistId:list.id,ordering:[1,0]})}));
 await page.goto(base);await page.locator('[data-chat-message]').fill('School options');await page.locator('[data-chat-send]').click();
 const original=page.getByRole('textbox',{name:'UK',exact:true});
 await expect(original).toBeVisible();
 const originalValue=await original.inputValue();
 await expect(page.getByText('Verified options are ready. Optional AI ordering is being prepared…')).toBeVisible();
 await expect(page.getByText('AI suggested order (same reviewed options; original copy remains unchanged)')).toBeVisible({timeout:15000});
 await expect(page.locator('[data-chat-result] ol li').first()).toHaveText('Beta — Management');
 await expect(original).toHaveValue(originalValue);
});
