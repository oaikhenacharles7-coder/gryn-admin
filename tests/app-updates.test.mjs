import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {versionParts,compareVersions,installedApp,approvedDownload,releaseStatus,shouldNotify,fetchRelease} from '../public/app-updates.mjs';
const origin='https://gryn-admin-cyan.vercel.app';
const sha256='a'.repeat(64);
const windows={version:'1.0.3',published:true,signingVerified:true,sha256,downloadUrl:'/downloads/GII-CRM-Setup-1.0.3.exe'};
const android={version:'1.0.3',versionCode:10003,published:true,signingVerified:true,sha256,downloadUrl:'/downloads/GII-CRM-1.0.3.apk'};
test('native client version detection is strict and numerical',()=>{
 assert.deepEqual(installedApp('Mozilla/5.0 GRYNCRM/1.0.2 (Windows)'),{platform:'windows',version:'1.0.2'});
 assert.deepEqual(installedApp('Mozilla/5.0 GRYNCRM/1.0.1 (Android)'),{platform:'android',version:'1.0.1'});
 for(const ua of ['Mozilla/5.0','GRYNCRM/1.0 (Android)','GRYNCRM/1.0.3 (iOS)','xGRYNCRM/1.0.3 (Windows)','GRYNCRM/01.0.3 (Windows)'])assert.equal(installedApp(ua),null);
 assert.deepEqual(versionParts('1.0.10'),[1,0,10]);assert.equal(compareVersions('1.0.10','1.0.3'),1);assert.equal(compareVersions('1.0.3','1.0.3'),0);assert.equal(compareVersions('1.0.2','1.0.3'),-1);assert.equal(compareVersions('bad','1.0.3'),null);
});
test('only a verified and explicitly published platform-specific installer is exposed',()=>{
 assert.equal(approvedDownload('windows',windows),origin+windows.downloadUrl);
 assert.equal(approvedDownload('android',android),origin+android.downloadUrl);
 assert.equal(approvedDownload('windows',{...windows,downloadUrl:'https://github.com/oaikhenacharles7-coder/gryn-admin/releases/download/v1.0.3/GII-CRM-Setup-1.0.3.exe'}),'https://github.com/oaikhenacharles7-coder/gryn-admin/releases/download/v1.0.3/GII-CRM-Setup-1.0.3.exe');
 for(const patch of [{published:false},{published:'true'},{signingVerified:false},{signingVerified:undefined},{sha256:'bad'},{version:'bad'},{downloadUrl:android.downloadUrl},{downloadUrl:'http://gryn-admin-cyan.vercel.app'+windows.downloadUrl},{downloadUrl:'https://gryn-admin-cyan.vercel.app.evil.example'+windows.downloadUrl},{downloadUrl:'https://gryn-admin-cyan.vercel.app@evil.example'+windows.downloadUrl},{downloadUrl:windows.downloadUrl+'?redirect=evil'},{downloadUrl:windows.downloadUrl+'#x'},{downloadUrl:'https://github.com/other/gryn-admin/releases/download/v1.0.3/GII-CRM-Setup-1.0.3.exe'}])assert.equal(approvedDownload('windows',{...windows,...patch}),null,JSON.stringify(patch));
 for(const code of [0,-1,1.5,'10003',null])assert.equal(approvedDownload('android',{...android,versionCode:code}),null);
});
test('notice is limited to an approved newer native release and deduplicated',()=>{
 const app={platform:'windows',version:'1.0.2'};
 const manifest={windows,android};const data=new Map();const storage={getItem:k=>data.get(k)};
 const fresh=releaseStatus('windows',app.version,manifest);
 assert.equal(fresh.kind,'available');assert.equal(shouldNotify(app,fresh,storage),true);
 data.set('gii-update-notice:windows:1.0.3','1');
 assert.equal(shouldNotify(app,fresh,storage),false);
 assert.equal(releaseStatus('windows','1.0.3',manifest).kind,'current');
 assert.equal(releaseStatus('windows','2.0.0',manifest).kind,'current');
 assert.equal(releaseStatus('windows',null,manifest).kind,'download');
 assert.equal(releaseStatus('windows','1.0.2',{windows:{...windows,published:false}}).kind,'unpublished');
 assert.equal(shouldNotify(app,{kind:'unpublished'},storage),false);
 assert.equal(shouldNotify(null,fresh,storage),false);
 assert.equal(releaseStatus('android','bad',manifest).kind,'unavailable');
 assert.equal(releaseStatus('android','1.0.2',{}).kind,'unavailable');
});
test('release checks bypass caches, reject redirects and fail safely',async()=>{
 const result=await fetchRelease(async(url,opts)=>{assert.equal(url,'/native-release.json');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');return {ok:true,text:async()=>JSON.stringify({windows,android})};});
 assert.deepEqual(result,{windows,android});
 for(const response of [{ok:false},{ok:true,text:async()=>'['},{ok:true,text:async()=>'null'},{ok:true,text:async()=>'[]'},{ok:true,text:async()=>' '.repeat(65537)}])await assert.rejects(()=>fetchRelease(async()=>response));
 await assert.rejects(()=>fetchRelease(async()=>{throw Error('offline')}));
});
test('candidate versions and update entry points are aligned; no unsigned downloads published',()=>{
 const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const manifest=JSON.parse(read('public/native-release.json'));
 for(const p of ['windows','android']){assert.equal(manifest[p].version,'1.0.3');assert.equal(manifest[p].published,false);assert.equal(approvedDownload(p,manifest[p]),null);}
 assert.equal(manifest.android.versionCode,10003);
 assert.match(read('native/windows/Program.cs'),/Version = "1\.0\.3"/);
 assert.match(read('native/windows/Program.cs'),/Check for updates/);
 assert.match(read('native/android/app/src/main/java/com/grynindex/crm/MainActivity.java'),/GRYNCRM\/1\.0\.3 \(Android\)/);
 assert.match(read('native/android/app/src/main/java/com/grynindex/crm/MainActivity.java'),/Check updates/);
 assert.match(read('native/android/app/build.gradle'),/versionCode 10003; versionName '1\.0\.3'/);
 assert.match(read('public/workspace-design.mjs'),/data-gryn-check-updates/);
 assert.match(read('public/install.html'),/data-gryn-check-updates/);
 assert.match(read('public/gryn-app.mjs'),/mountAppUpdates\(\)/);
 assert.match(read('scripts/pwa-assets.mjs'),/gryn-app-192-v103\.png/);
});
