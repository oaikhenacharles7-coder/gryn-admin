import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
for(const width of [390,1280])test('dashboard calculator closes, clears and rejects delayed quotes '+width,async({page})=>{
 await page.setViewportSize({width,height:850});
 let mode='fresh',calls=0;
 await page.route('**/*',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/study-cost.mjs')return route.fulfill({contentType:'text/javascript',body:readFileSync('public/study-cost.mjs','utf8')});
  if(path==='/api/gryn/study-fx'){
   calls++;
   return route.fulfill({status:mode==='outage'?503:200,json:{source:'Open Exchange Rates',rates:{GBP:0.8,NGN:1600,GHS:12},asOf:Date.now()-(mode==='old'?3700000:0),expires:Date.now()+3600000}});
  }
  return route.fulfill({contentType:'text/html',body:readFileSync('public/study-cost-preview.html','utf8')});
 });
 await page.goto('https://calculator.invalid/');
 await page.locator('#estimator').click();
 await expect(page.locator('[data-rate-feedback]')).toContainText('Fictional');
 for(const [name,value] of Object.entries({tuition:'15000',visaMonths:'18',monthlyLiving:'1000'}))await page.locator('[name='+name+']').fill(value);
 await expect(page.locator('[data-cost-result]')).toContainText('NGN');
 await page.locator('[name=home]').selectOption('GHS');
 await expect(page.locator('[data-quick-result]')).toContainText('GHS');
 expect(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1)).toBe(true);
 await page.locator('[data-cost-close]').click();
 await expect(page.locator('dialog')).toHaveCount(0);
 expect(calls).toBe(0);
 for(mode of ['fresh','old','outage']){
  await page.evaluate(async()=>{(await import('./study-cost.mjs')).openStudyCosts()});
  await expect(page.locator('[data-rate-feedback]')).toContainText(mode==='fresh'?'Open Exchange':mode==='old'?'Delayed':'unavailable');
  await expect(page.locator('[name=tuition]')).toHaveValue('');
  await expect(page.locator('[data-quick-result]')).toContainText(mode==='fresh'?'NGN':'unavailable');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
 }
 expect(calls).toBe(3);
});
