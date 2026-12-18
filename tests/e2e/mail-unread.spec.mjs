import {test,expect} from '@playwright/test';
import {existsSync,readFileSync} from 'node:fs';
test('mail shows server-wide unread total and updates it only after confirmed read and unread',async({page})=>{
 let unread=42,seen=false,failRead=false,actions=0;
 const message={uid:'8',uidValidity:'42',from:'sender@example.test',name:'Sender',subject:'Synthetic email',date:'2026-12-17T09:00:00Z',seen,text:'Fixture only'};
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url()),path=u.pathname;
  if(path==='/api/gryn/staff-mail/status')return route.fulfill({json:{email:'staff@example.test',connected:true,networkEnabled:true,attachmentsEnabled:true}});
  if(path==='/api/gryn/staff-mail/inbox')return route.fulfill({json:{folder:'inbox',uidValidity:'42',unreadCount:unread,messages:[{...message,seen}]}});
  if(path==='/api/gryn/staff-mail/unread')return route.fulfill({json:{unreadCount:unread}});
  if(path==='/api/gryn/staff-mail/message')return route.fulfill({json:{...message,seen,replyTo:message.from,attachments:[]}});
  if(path==='/api/gryn/staff-mail/action'){
   actions++;const b=route.request().postDataJSON();if(failRead)return route.fulfill({status:502,json:{error:'Synthetic failure'}});
   if(b.action==='read'&&!seen){seen=true;unread--;}if(b.action==='unread'&&seen){seen=false;unread++;}
   return route.fulfill({json:{action:b.action,unreadCount:unread}});
  }
  if(path.startsWith('/api/'))return route.fulfill({json:{ok:true}});
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="host"></div><script type="module">import {emailPage,mountEmail} from "/staff-email.mjs"; const host=document.getElementById("host");host.innerHTML=emailPage();await mountEmail(host.firstElementChild);</script>'});
  if(/^\/[\w./-]+$/.test(path)&&!path.includes('..')&&existsSync('public'+path))return route.fulfill({path:'public'+path,...(path.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  return route.fulfill({status:404,body:''});
 });
 await page.goto('https://mail-fixture.invalid/');
 const badge=page.locator('[data-inbox-unread]');
 await expect(badge).toHaveText('42');
 failRead=true;
 await page.locator('[data-mail-open="8"]').click();
 await expect(page.locator('[data-mail-status]')).toContainText('Read status could not be saved');
 await expect(badge).toHaveText('42');
 failRead=false;
 await page.locator('.mail-more summary').click();
 await page.locator('[data-action="read"]').click();
 await expect(badge).toHaveText('41');
 await page.locator('[data-action="unread"]').click();
 await expect(badge).toHaveText('42');
 expect(actions).toBe(3);
});
