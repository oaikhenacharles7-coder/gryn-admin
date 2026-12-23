import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
test('assigned task queue opens, validates selection, saves and refreshes',async({page})=>{
 const out=await build({entryPoints:['public/referral-reconciliation.mjs'],bundle:true,write:false,format:'iife',globalName:'ReconcileTest'});
 await page.setContent('<main id="task"></main>');await page.addScriptTag({content:out.outputFiles[0].text});
 await page.evaluate(async()=>{
  const host=document.querySelector('#task');host.innerHTML=ReconcileTest.reconciliationMarkup();
  const taskId=ReconcileTest.RECONCILIATION_TASK_ID;
  let remaining=true;
  await ReconcileTest.mountReferralReconciliation(host.querySelector('section'),taskId,{
   request:async()=>new Response(JSON.stringify({cases:remaining?[{student:'Synthetic Student',applications:[{id:'a1',reference:'TEST-01',school:'Synthetic School',course:'Course',applicationIds:['a1']}]}]:[],agents:[{id:'r1',name:'Synthetic Referral',accessStatus:'Active'}]})),
   save:async payload=>{if(payload.taskId!==taskId||payload.referralId!=='r1'||!payload.identityConfirmed)throw Error('Incorrect request');remaining=false;}
  });
 });
 await expect(page.getByText('1 unresolved student case(s)')).toBeVisible();
 await page.getByRole('button',{name:'Save referral'}).click();
 await expect(page.getByText('Choose GII or a registered referral and confirm ownership first.',{exact:true})).toBeVisible();
 await page.getByLabel('Verified ownership').selectOption('r1');
 await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'Save referral'}).click();
 await expect(page.getByText('No unresolved referrals remain')).toBeVisible();
});
test('GII ownership confirmation never grants external referral access',async({page})=>{
 const out=await build({entryPoints:['public/referral-reconciliation.mjs'],bundle:true,write:false,format:'iife',globalName:'ReconcileTest'});
 await page.setContent('<main id="task"></main>');await page.addScriptTag({content:out.outputFiles[0].text});
 await page.evaluate(async()=>{
  const host=document.querySelector('#task');host.innerHTML=ReconcileTest.reconciliationMarkup();
  const taskId=ReconcileTest.RECONCILIATION_TASK_ID;let remaining=true;
  await ReconcileTest.mountReferralReconciliation(host.querySelector('section'),taskId,{
   request:async()=>new Response(JSON.stringify({cases:remaining?[{student:'Internal synthetic case',studentPortalLinked:true,applications:[{id:'a1',reference:'TEST-02',school:'Synthetic School',course:'Course',applicationIds:['a1']}]}]:[],internalOption:{id:'gii',name:'GII – Gryn Index Initiative (internal)'},agents:[{id:'r1',name:'Synthetic Referral',accessStatus:'Active'}]})),
   save:async payload=>{if(payload.taskId!==taskId||payload.ownership!=='gii'||payload.referralId!==''||!payload.identityConfirmed)throw Error('Incorrect internal classification');remaining=false;}
  });
 });
 await expect(page.getByRole('option',{name:'Synthetic Referral · Active'})).toHaveCount(0);
 await page.getByLabel('Verified ownership').selectOption('internal:gii');
 await expect(page.getByText('no referral portal access will be granted.',{exact:false})).toBeVisible();
 await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'Save referral'}).click();
 await expect(page.getByText('No unresolved referrals remain')).toBeVisible();
});
