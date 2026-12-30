import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
for(const width of [390,1366])test('Campaign assignment and relief request on '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:820});
 const people=[{id:'a',name:'First officer'},{id:'b',name:'Second officer'}],requests=[];
 await page.route('**/*',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(/^\/(lead-batch|staff-calendar|view-controls|network-retry)\.mjs$/.test(path))return route.fulfill({body:await readFile('public'+path),contentType:'text/javascript'});
  if(path.startsWith('/api/gryn/')){
   const b=req.method()==="POST"?req.postDataJSON():{};requests.push(b);
   if(path.endsWith('lead-batch'))return route.fulfill({json:b.commit?{created:b.rows.length}:{rows:b.rows.map(row=>({row,error:''})),people}});
   return route.fulfill({json:{actor:'a',people,review:false,tasks:[],requests:[],archives:[],today:'2027-01-01',balance:20,nextBalance:20}});
  }
  return route.fulfill({contentType:'text/html',body:`<button data-calendar-open="leave">Leave</button><dialog></dialog><script type="module">
    import {installCalendar} from './staff-calendar.mjs';import {campaignDialog} from './lead-batch.mjs';import {esc} from './view-controls.mjs';
    const dialog=(title,html)=>{const d=document.querySelector('dialog');d.innerHTML=html;d.showModal()};
    installCalendar({dialog,toast:m=>document.title=m,flush:async()=>{},failed:()=>false,actor:()=>'a'});
    campaignDialog({dialog,esc,save:async()=>{},apply:d=>document.querySelector('dialog').close()});</script>`});
 });
 await page.goto('https://qa.invalid/');
 await page.locator('#leadFile').setInputFiles({name:'example.csv',mimeType:'text/csv',buffer:Buffer.from('Name,Phone\nFirst,08000000000\nSecond,08000000001')});
 await page.selectOption('#assignAll','a');await page.locator('[data-officer]').last().selectOption('b');
 await page.click('#importLeads');await page.click('[data-calendar-open]');await page.getByText('Request leave',{exact:true}).click();
 expect(requests[1].rows.map(x=>x.staffId)).toEqual(['a','b']);
 await page.fill('[name=start]','2027-02-01');await page.fill('[name=end]','2027-02-05');await page.selectOption('[name=relief]','b');await page.fill('[name=handover]','Follow up');
 await page.click('[data-calendar-op=request]');await expect(page).toHaveTitle('Saved.');expect(requests.at(-1).relief).toBe('b');
});
