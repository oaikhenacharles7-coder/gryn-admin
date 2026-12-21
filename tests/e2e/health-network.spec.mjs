import {test,expect} from '@playwright/test';
import {migrate} from '../../public/enterprise.mjs';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';

test('health: compiled CRM cold sign in and menus on constrained networks',async({browser})=>{
 test.setTimeout(300000);
 execFileSync(process.execPath,['scripts/build.mjs'],{env:{...process.env,VERCEL_ENV:'production',GRYN_STAFF_MODULES:'true',GRYN_FOCUS_DASHBOARD:'true',GRYN_WORKFLOW_AUTOMATION:'true',GRYN_SECURITY_V2:'true',GRYN_COMPACT_SAVES:'true'},stdio:'pipe'});
 const root=resolve('.vercel/output/static'),state=migrate();
 const login=readFileSync(resolve(root,'index.html'),'utf8'),dashboard=readFileSync(resolve(root,'dashboard.html'),'utf8'),staff=readFileSync(resolve(root,'staff.html'),'utf8');
 const brand=login.match(/\/features\/brand-[a-f0-9]+\.webp/)?.[0];
 expect(brand).toBeTruthy();expect(dashboard).toContain(brand);expect(staff).toContain(brand);expect(statSync(resolve(root,'.'+brand)).size).toBeLessThan(40000);
 state.workflowPolicy='team-compliance-v2';
 // Two distinct synthetic accounts; no production records, credentials or network requests.
 for(const {actor,kbps,latency,width} of [{actor:'demo-owner',kbps:1500,latency:150,width:1280},{actor:'demo-owner',kbps:400,latency:400,width:1280},{actor:'demo-ops',kbps:400,latency:400,width:390}]){
 let bytes=0,stateCalls=0,loginCalls=0,errors=[],speed={kbps,latency,actor,width};
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://local.test').pathname;
  let body,type='application/json',status=200;
  if(path==='/api/gryn/login'){loginCalls++;body=JSON.stringify({actor,role:state.staff.find(s=>s.id===actor).accessRole});}
  else if(path==='/api/gryn/state'){stateCalls++;body=JSON.stringify({state,actor,actors:[actor],version:1});}
  else if(path==='/api/gryn/staff-mail/status')body=JSON.stringify({email:'synthetic@example.test',connected:true,networkEnabled:true,configured:true});
  else if(path==='/api/gryn/staff-mail/inbox')body=JSON.stringify({folder:new URL(req.url,'http://local.test').searchParams.get('folder')||'inbox',messages:[]});
  else if(path==='/api/gryn/notifications')body=JSON.stringify({notifications:[]});
  else if(path==='/api/gryn/school-enquiries')body=JSON.stringify({schools:[],regions:[],history:[],shortlists:[],results:[]});
  else if(path.startsWith('/api/'))body=JSON.stringify({ok:true,messages:[],notifications:[],tasks:[]});
  else{
   let f=resolve(root,'.'+(path==='/'?'/index.html':path));if(!f.startsWith(root+'/')||!existsSync(f)||!statSync(f).isFile()){res.writeHead(404);return res.end()}
   body=readFileSync(f);type=path.endsWith('.mjs')||path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':path.endsWith('.jpg')||path.endsWith('.jpeg')?'image/jpeg':'text/html';
  }
  const data=gzipSync(body);bytes+=data.length;res.writeHead(status,{'Content-Type':type,'Content-Encoding':'gzip','Cache-Control':path.startsWith('/features/')?'public,max-age=31536000,immutable':'no-store'});res.end(data);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const origin='http://127.0.0.1:'+server.address().port;
 const context=await browser.newContext({viewport:{width,height:800}});
 try{
 // Synthetic installed-app display mode; no production bypass or credential.
 await context.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{...original(q),matches:true,media:q}:original(q);});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message.slice(0,130)));
 // Hard block cross-origin traffic without Playwright routing, preserving HTTP browser caching.
 const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
 await cdp.send('Network.emulateNetworkConditions',{offline:false,downloadThroughput:kbps*125,uploadThroughput:Math.max(100,kbps/3)*125,latency,connectionType:'cellular3g'});
 let start=performance.now();await page.goto(origin+'/?portal='+ (actor==='demo-owner'?'admin':'staff'),{waitUntil:'commit',timeout:90000});
 await page.locator('#email').waitFor({state:'visible',timeout:90000});await page.locator('#password').waitFor({state:'visible'});
 speed.loginFormMs=Math.round(performance.now()-start);
 await page.locator('#email').fill('synthetic@example.test');await page.locator('#password').fill('fixture-only');
 start=performance.now();await page.locator('button[type=submit]').click();
 await page.locator('#study-cost-launch').waitFor({state:'visible',timeout:90000});
 await page.locator('#grynBoot').waitFor({state:'detached',timeout:90000});
 speed.signInToDashboardMs=Math.round(performance.now()-start);speed.coldGzipBytes=bytes;
 speed.menus={};for(const route of ['leads','applications','tasks','notifications','compliance','visa','referrals','enquiries','email','monitor']){
  const item=page.locator('#nav [data-route="'+route+'"]').first();
  if(await item.count()===0){speed.menus[route]='unavailable';continue;}
  start=performance.now();await item.evaluate(e=>{const details=e.closest('details');if(details)details.open=true;e.click()});
  await page.waitForFunction(route=>document.body.dataset.page===route,route,{timeout:25000});
  await page.waitForFunction(()=>{const c=document.getElementById('content');return c&&c.innerText.trim().length>0&&!/^Loading/i.test(c.innerText.trim())&&!c.querySelector('[data-feature]')},null,{timeout:25000});
  if(route==='enquiries')await expect(page.locator('#schoolEnquiriesWorkspace [data-open-enquiry]')).toBeVisible({timeout:25000});
  if(route==='email')await expect(page.locator('#staffEmailWorkspace .mail-split')).toBeVisible({timeout:25000});
  speed.menus[route]=Math.round(performance.now()-start);
 }
 speed.loginCalls=loginCalls;speed.stateCalls=stateCalls;speed.errors=errors.slice(0,4);console.log('HEALTH_BENCH '+JSON.stringify(speed));expect(loginCalls).toBe(1);expect(errors).toEqual([]);
 }finally{await context.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
 }
});


test('ordinary browser opens normal login on desktop and mobile',async({browser})=>{
 const root=resolve('.vercel/output/static');
 if(!existsSync(resolve(root,'install.html')))execFileSync(process.execPath,['scripts/build.mjs'],{env:{...process.env,VERCEL_ENV:'production'},stdio:'pipe'});
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:800},serviceWorkers:'block'});
  try{
   const page=await context.newPage();let api=0;
   await page.route('https://install.test/**',route=>{
    const p=new URL(route.request().url()).pathname;
    if(p.startsWith('/api/')){api++;return route.fulfill({status:401,body:'{}'});}
    const path=resolve(root,'.'+(p==='/'||p==='/admin_login'||p==='/staff_login'?'/index.html':p));
    if(!path.startsWith(root+'/')||!existsSync(path)||!statSync(path).isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path,...(p.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
   });
   for(const path of ['/','/admin_login','/staff_login']){
    await page.goto('https://install.test'+path);
    await expect(page).not.toHaveURL('https://install.test/install.html');
    if(path==='/')await page.locator('[data-role="Admin"]').click();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   }
   // Any API request was denied by the synthetic server; no protected state was served.
  }finally{await context.close();}
 }
});
