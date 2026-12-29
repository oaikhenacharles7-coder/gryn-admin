// A real Chromium interaction test against local synthetic release records only.
// No production origin, sign-in, real user data, installer download or deployment.
import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const files = new Map([
  ['/app-updates.mjs', 'text/javascript'],
  ['/app-updates.css', 'text/css'],
  ['/workspace.css', 'text/css'],
  ['/gryn-app.mjs', 'text/javascript'],
  ['/install.html', 'text/html'],
]);
const shell = '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/workspace.css"><link rel="stylesheet" href="/app-updates.css"></head><body><div class="shell"><header><button type="button" data-gryn-check-updates>Check for updates</button></header><main>CRM synthetic workspace</main></div><script type="module" src="/gryn-app.mjs"></script></body></html>';
const hash = 'a'.repeat(64); // Deliberately synthetic; never used for distribution.
function manifest(version='1.0.3', published=true) {
  const common={version,published,signingVerified:published,sha256:hash};
  return {
    windows:{...common,downloadUrl:'/downloads/GII-CRM-Setup-'+version+'.exe'},
    android:{...common,versionCode:10000+Number(version.split('.')[2]),downloadUrl:'/downloads/GII-CRM-'+version+'.apk'},
  };
}
let release=manifest(), unavailable=false;
const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  res.setHeader('Cache-Control','no-store');
  if(pathname==='/native-release.json'){
    res.setHeader('Content-Type','application/json');
    if(unavailable){res.statusCode=503;res.end('{}');return;}
    res.end(JSON.stringify(release));return;
  }
  if(pathname==='/dashboard.html'||pathname==='/staff.html'){
    res.setHeader('Content-Type','text/html');res.end(shell);return;
  }
  if(files.has(pathname)){
    try {
      const data=await readFile(fileURLToPath(new URL('../public'+pathname,import.meta.url)));
      res.setHeader('Content-Type',files.get(pathname));res.end(data);
    }catch{res.statusCode=500;res.end();}
    return;
  }
  res.statusCode=404;res.end();
});
let browser;
const baseWait = async(page,action) => {
  const response=page.waitForResponse(r=>r.url().endsWith('/native-release.json'));
  await action();
  await (await response).finished();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
};
try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
  async function session(platform,width,fn){
    const context=await browser.newContext({
      viewport:{width,height:800},serviceWorkers:'block',
      userAgent:platform?'Mozilla/5.0 GRYNCRM/1.0.2 ('+platform+')':'Mozilla/5.0 BrowserTest',
    });
    // Prevent any non-local request, including a mistaken installer navigation.
    await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    try{await fn(await context.newPage());}finally{await context.close();}
  }
  for(const [platform,width,path] of [['Windows',1280,'/dashboard.html'],['Android',360,'/staff.html']]){
    release=manifest();
    await session(platform,width,async page=>{
      await page.goto(origin+path);
      const notice=page.locator('.gryn-update-notice');
      await expect(notice).toContainText('1.0.3 is available for '+platform);
      assert.notEqual(await notice.evaluate(el=>getComputedStyle(el).position),'fixed','Update notice must not inherit the fixed CRM sidebar');
      assert.equal(await notice.evaluate(el=>getComputedStyle(el).flexDirection),'row','Notice must be a horizontal or wrapped banner');
      await notice.getByRole('button',{name:'Review update'}).click();
      const dialog=page.getByRole('dialog',{name:'GII CRM updates'});
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText('Installed 1.0.2');
      const link=dialog.getByRole('link',{name:'Download '+platform+' 1.0.3'});
      await expect(link).toHaveAttribute('href', 'https://gryn-admin-cyan.vercel.app/downloads/'+(platform==='Windows'?'GII-CRM-Setup-1.0.3.exe':'GII-CRM-1.0.3.apk'));
      await expect(dialog).toContainText(hash);
      assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'Dialog must not overflow horizontally');
      await dialog.getByRole('button',{name:'Close',exact:true}).click();
      await expect(dialog).not.toBeVisible();
      await baseWait(page,()=>page.reload());
      await page.getByRole('button',{name:'Check for updates'}).click();
      await expect(dialog.getByRole('link',{name:'Download '+platform+' 1.0.3'})).toBeVisible();
      await expect(notice).toHaveCount(0); // Reviewing once survives reload.
      await dialog.getByRole('button',{name:'Close',exact:true}).click();
      release=manifest('1.0.4');
      await page.reload();
      await expect(notice).toContainText('1.0.4 is available');
      await notice.getByRole('button',{name:'Dismiss'}).click();
      await expect(notice).toHaveCount(0);
      await baseWait(page,()=>page.reload());
      await page.getByRole('button',{name:'Check for updates'}).click();
      await expect(dialog.getByRole('link',{name:'Download '+platform+' 1.0.4'})).toBeVisible();
      await expect(notice).toHaveCount(0);
    });
    console.log(platform+' update notice, review, narrow-screen layout, manual check and per-version dismissal: PASS');
  }
  // A running session sees a new release on focus, without page reload,
  // and the banner is removed if the release is withdrawn.
  release=manifest('1.0.3',false);
  await session('Android',360,async page=>{
    await page.addInitScript(()=>{
      const now=Date.now;window.__qaAdvance=0;Date.now=()=>now()+window.__qaAdvance;
    });
    await baseWait(page,()=>page.goto(origin+'/staff.html'));
    const notice=page.locator('.gryn-update-notice');
    await expect(notice).toHaveCount(0);
    release=manifest();
    await baseWait(page,()=>page.evaluate(()=>{window.__qaAdvance+=61000;window.dispatchEvent(new Event('focus'));}));
    await expect(notice).toContainText('1.0.3 is available');
    release=manifest('1.0.3',false);
    await baseWait(page,()=>page.evaluate(()=>{window.__qaAdvance+=61000;window.dispatchEvent(new Event('focus'));}));
    await expect(notice).toHaveCount(0);
  });
  console.log('Active-session foreground recheck and release withdrawal: PASS');
  release=manifest('1.0.3',false);
  await session('Windows',1280,async page=>{
    await page.goto(origin+'/dashboard.html');
    await page.getByRole('button',{name:'Check for updates'}).click();
    const dialog=page.getByRole('dialog',{name:'GII CRM updates'});
    await expect(dialog).toContainText('not available as a verified download yet');
    await expect(dialog.locator('.gryn-update-download')).toHaveCount(0);
    await expect(page.locator('.gryn-update-notice')).toHaveCount(0);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
    release=manifest();
    release.windows.downloadUrl='https://invalid.example/GII-CRM-Setup-1.0.3.exe';
    await page.getByRole('button',{name:'Check for updates'}).click();
    await expect(dialog).toContainText('not available as a verified download yet');
    await expect(dialog.locator('.gryn-update-download')).toHaveCount(0);
    await dialog.getByRole('button',{name:'Close',exact:true}).click();
    unavailable=true;
    await page.getByRole('button',{name:'Check for updates'}).click();
    await expect(dialog).toContainText('Update check unavailable');
    await expect(dialog.locator('.gryn-update-download')).toHaveCount(0);
    unavailable=false;
  });
  console.log('Unpublished, disallowed download origin and unavailable service: PASS');
  release=manifest();
  await session(null,360,async page=>{
    await page.goto(origin+'/install.html?platform=android&installed=1.0.2');
    await page.getByRole('button',{name:'Check for updates'}).click();
    const dialog=page.getByRole('dialog',{name:'GII CRM updates'});
    await expect(dialog).toContainText('Installed 1.0.2');
    await expect(dialog.getByRole('link',{name:'Download Android 1.0.3'})).toBeVisible();
    await expect(dialog.getByRole('link',{name:'Download Windows 1.0.3'})).toHaveCount(0);
    await expect(page.locator('.gryn-update-notice')).toHaveCount(0);
  });
  console.log('Actual public installation page, native platform/version hand-off: PASS');
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
