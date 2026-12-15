import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
test('Monitoring cards, Staff 360 and role controls fit mobile and desktop',async({page})=>{
 const out=await build({entryPoints:['public/operations.mjs'],bundle:true,write:false,format:'iife',globalName:'StaffTest',external:['/vendor/*']});
 await page.setContent('<main id="desk"></main><dialog id="dialog"></dialog>');
 await page.addScriptTag({content:out.outputFiles[0].text});
 await page.evaluate(()=>{
   const staff=['Owner','Admission Team','Marketing Team'].map((accessRole,i)=>({name:'Example Team Member '+i,accessRole,id:'s'+i}));
   const state={staff,profiles:[],applications:[],tasks:[{staffId:'s1',text:'Follow up',day:'2026-01-01'}],leads:[],issues:[],activityLog:[],visas:[],payments:[]};
   const desk=document.querySelector('#desk'),d=document.querySelector('dialog');
   const ctx={state:()=>state,actor:()=>'s0',mayControl:u=>u.id!=='s0',render:()=>{desk.innerHTML=ops.monitor()},dialog:(t,h)=>{d.innerHTML=h;if(!d.open)d.showModal()},toast:console.error};
   const ops=StaffTest.createOperations(ctx);ctx.render();
 });
 for(const [width,columns] of [[390,1],[850,2],[1440,3]]){
  await page.setViewportSize({width,height:900});
  await expect(page.locator('.gxCard')).toHaveCount(3);
  expect(await page.locator('.gxGrid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 }
 await page.getByRole('button',{name:'Manage Example Team Member 1'}).click();
 await expect(page.getByRole('button',{name:'Suspend',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Remove account'}).click();
 await expect(page.getByText('Review assignments')).toBeVisible();
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Staff 360°'}).first().click();
 await expect(page.getByRole('button',{name:'Attendance'})).toBeVisible();
 await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Table',exact:true}).click();
 await expect(page.locator('tbody tr')).toHaveCount(3);
});