import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
for (const file of ['staff.html','dashboard.html']) {
 test('Session timer stays visible and advances on '+file, async ({page})=>{
  const source=await fs.readFile('public/'+file,'utf8');
  // Real shell and styles, offline synthetic session. Never run login or fetch staff data.
  const html=source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<section id="grynBoot"[\s\S]*?<\/section>/,'');
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!=='https://timer.test')return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
   if(!/^\/[\w.-]+\.(mjs|css)$/.test(u.pathname))return route.abort();
   return route.fulfill({path:'public'+u.pathname,contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript'});
  });
  await page.clock.install({time:new Date('2026-12-16T11:00:00Z')});
  await page.goto('https://timer.test/');
  await page.evaluate(async()=>{
   const {installPersonalWorkspace}=await import('/personal-workspace.mjs');
   const {installWorkspaceDesign}=await import('/workspace-design.mjs');
   const start=Date.now()-3723000;
   const state={staff:[{id:'synthetic',name:'Test Ticketing',accessRole:'Admission Team'}],loginStarts:{synthetic:start},timerEnds:{synthetic:Date.now()+3600000},loginLocations:[{actor:'synthetic',loginAt:new Date(start).toISOString()}]};
   const ctx={actor:()=> 'synthetic',state:()=>state,route:()=> 'dashboard'};
   installPersonalWorkspace(ctx).update();
   installWorkspaceDesign(ctx).update();
  });
  const timer=page.locator('.header-clock [data-session-clock]');
  await expect(timer).toHaveText(/^01:02:/);
  const first=await timer.innerText();
  await page.clock.runFor(2200);
  expect(await timer.innerText()).not.toBe(first);
  for(const width of [320,390,600,768,851,1024,1190,1191,1366]){
   await page.setViewportSize({width,height:800});
   await expect(timer).toBeVisible();
   await expect(timer).toBeInViewport({ratio:1});
   await expect.poll(()=>timer.evaluate(el=>{
    const b=el.getBoundingClientRect();
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return hit===el?'clock':(hit?.tagName+'#'+hit?.id+'.'+hit?.className);
   }), {message:'uncovered at '+width,timeout:2500}).toBe('clock');
   await expect(page.locator('header .workspace-menu summary')).toBeInViewport({ratio:1});
  }
 });
}
