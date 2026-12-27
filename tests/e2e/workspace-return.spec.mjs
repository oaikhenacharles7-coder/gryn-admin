import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const origin='https://crm-return-fixture.test';
const root=new URL('../../public/',import.meta.url);
const mime={html:'text/html',mjs:'text/javascript',js:'text/javascript',css:'text/css',png:'image/png',webp:'image/webp'};
async function site(page,{mfa=false}={}){
 let signedIn=false;
 await page.route(origin+'/**',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(p==='/api/gryn/login'){
   expect(req.postDataJSON().portal).toBe('Staff');signedIn=true;
   return route.fulfill({json:{ok:true,enrollmentRequired:mfa}});
  }
  if(p==='/api/gryn/mfa-status')return route.fulfill({json:{enabled:true}});
  if(p==='/api/gryn/state')return route.fulfill({status:401,json:{error:'Sign in required.'}});
  if(p==='/staff.html'&&signedIn)return route.fulfill({contentType:'text/html',body:'<h1>Authenticated fixture destination</h1>'});
  if(!/^\/[a-zA-Z0-9_./-]+$/.test(p)||p.includes('..'))return route.fulfill({status:404});
  try{return route.fulfill({contentType:mime[p.split('.').pop()]||'application/octet-stream',body:await readFile(new URL(p.slice(1),root))});}
  catch{return route.fulfill({status:404});}
 });
}
async function login(page){
 await page.locator('#email').fill('synthetic@example.invalid');
 await page.locator('#password').fill('SyntheticPassword123');
 await page.locator('form [type=submit]').click();
}
test('email app-link fallback returns signed-out staff to the intended page after sign-in',async({page})=>{
 await site(page);
 await page.goto(origin+'/open-crm.html?portal=staff&route=applications');
 await expect(page.locator('#native')).toHaveAttribute('href','giicrm://open/applications?portal=staff');
 await expect(page.locator('#web')).toHaveAttribute('href','/staff.html#applications');
 await page.locator('#web').click();
 await expect(page).toHaveURL(origin+'/index.html?portal=staff&route=applications');
 await login(page);
 await expect(page).toHaveURL(origin+'/staff.html#applications');
 await expect(page.getByText('Authenticated fixture destination')).toBeVisible();
});
test('staff deep-link destination survives the MFA handoff and stays on the CRM origin',async({page})=>{
 await site(page,{mfa:true});
 await page.goto(origin+'/index.html?portal=staff&route=notifications');
 await login(page);
 await expect(page).toHaveURL(origin+'/mfa.html?portal=staff&route=notifications');
 await page.getByRole('link',{name:'Continue to the CRM'}).click();
 await expect(page).toHaveURL(origin+'/staff.html#notifications');
});
