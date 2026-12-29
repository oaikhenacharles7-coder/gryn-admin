import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
for(const width of [390,1280])test('dashboard calculator closes, clears and rejects delayed quotes '+width,async({page})=>{
 await page.setViewportSize({width,height:850});
 let mode='fresh',calls=0;
 await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/study-cost.mjs'||path==='/calculation-tools.mjs')return route.fulfill({contentType:'text/javascript',body:readFileSync('public'+path,'utf8')});
  if(path==='/api/gryn/study-fx'){
   calls++;
   return route.fulfill({status:mode==='outage'?503:200,json:{source:'Open Exchange Rates',rates:{GBP:0.8,NGN:1600,GHS:12},asOf:Date.now()-(mode==='old'?3700000:0),expires:Date.now()+3600000}});
  }
  return route.fulfill({contentType:'text/html',body:readFileSync('public/study-cost-preview.html','utf8')});
 });
 await page.goto('https://calculator.invalid/');
 await page.locator('#estimator').click();
 await expect(page.locator('[data-convert-feedback]')).toContainText('Fictional');
 await page.locator('[data-tool-tab=budget]').click();
 await expect(page.locator('[data-rate-feedback]')).toContainText('Fictional');
 for(const [name,value] of Object.entries({tuition:'15000',visaMonths:'18',monthlyLiving:'1000'}))await page.locator('[name='+name+']').fill(value);
 await expect(page.locator('[data-cost-result]')).toContainText('NGN');
 await page.locator('[name=home]').selectOption('GHS');
 await expect(page.locator('[data-cost-result]')).toContainText('GHS');
 expect(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBe(true);
 await page.locator('[data-cost-close]').click();
 await expect(page.locator('dialog')).toHaveCount(0);
 expect(calls).toBe(0);
 for(mode of ['fresh','old','outage']){
  await page.evaluate(async()=>{(await import('./study-cost.mjs')).openStudyCosts()});
  await expect(page.locator('[data-convert-result]')).toContainText(mode==='fresh'?'NGN':'unavailable');
  await page.locator('[data-tool-tab=budget]').click();
  await expect(page.locator('[data-rate-feedback]')).toContainText(mode==='fresh'?'Open Exchange':mode==='old'?'Delayed':'unavailable');
  await expect(page.locator('[name=tuition]')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
 }
 expect(calls).toBe(3);
});

import {migrate} from '../../public/enterprise.mjs';
import {existsSync} from 'node:fs';
for(const width of [390,1280])test('real dashboard renders a visible study calculator '+width,async({page})=>{
 await page.setViewportSize({width,height:850});
 const actor=width===390?'demo-ops':'demo-owner',state=migrate();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/gryn/state')return route.fulfill({json:{state,actor,actors:[actor],version:1}});
  if(path==='/api/gryn/study-fx')return route.fulfill({json:{source:'ExchangeRate-API daily',rates:{GBP:.8,NGN:1600},asOf:Date.now()-36000000,expires:Date.now()+3600000}});
  if(path.startsWith('/api/'))return route.fulfill({json:{ok:true}});
  if(/^\/[\w./-]+$/.test(path)&&!path.includes('..')&&existsSync('public'+path))return route.fulfill({path:'public'+path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  return route.fulfill({status:404,body:''});
 });
 await page.goto('https://calculator.invalid/'+(width===390?'staff.html?tool=study-cost':'dashboard.html'));
 const launcher=page.locator('#study-cost-launch');
 try{
  await expect(launcher).toBeVisible({timeout:6500});
  if(width===1280)await launcher.click({timeout:3500});
  await expect(page.locator('[data-rate-credit]')).toBeVisible({timeout:4000});
  await expect(page.locator('[data-convert-result]')).toContainText('NGN');
  await page.locator('[data-cost-close]').click({timeout:3000});
  await expect(launcher).toBeVisible();
  await expect(page.locator('#nav [data-act=openStudyCosts]')).toHaveCount(0);
 }catch(e){console.log(errors,await page.locator('#content').innerText().then(x=>x.slice(0,200)));throw e}
});
