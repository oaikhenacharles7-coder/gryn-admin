// The manifest is an availability record, never an instruction to execute code.
// Only a verified, explicitly published release can expose a download.
const VERSION=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const OFFICIAL='https://gryn-admin-cyan.vercel.app';
const GITHUB='https://github.com/oaikhenacharles7-coder/gryn-admin/releases/download/';
export const platforms=['windows','android'];
export function versionParts(value){return typeof value==='string'&&VERSION.test(value)?value.split('.').map(Number):null;}
export function compareVersions(a,b){
 const x=versionParts(a),y=versionParts(b);if(!x||!y)return null;
 for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i]?1:-1;}return 0;
}
export function installedApp(ua=''){
 const m=String(ua).match(/(?:^|\s)GRYNCRM\/([\d.]+) \((Windows|Android)\)(?:\s|$)/);
 return m&&versionParts(m[1])?{platform:m[2].toLowerCase(),version:m[1]}:null;
}
export function approvedDownload(platform,release){
 if(!platforms.includes(platform)||!release||release.published!==true||release.signingVerified!==true||!versionParts(release.version)||!(/^[a-f0-9]{64}$/i.test(release.sha256||'')))return null;
 if(platform==='android'&&(!Number.isSafeInteger(release.versionCode)||release.versionCode<=0))return null;
 const name=platform==='windows'?'GII-CRM-Setup-'+release.version+'.exe':'GII-CRM-'+release.version+'.apk';
 if(typeof release.downloadUrl!=='string')return null;
 let url;try{url=new URL(release.downloadUrl,OFFICIAL);}catch{return null;}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)return null;
 const approved=[OFFICIAL+'/downloads/'+name,GITHUB+'v'+release.version+'/'+name];
 return approved.includes(url.href)?url.href:null;
}
export function releaseStatus(platform,installed,manifest){
 const record=manifest&&manifest[platform];
 if(!platforms.includes(platform)||!record||!versionParts(record.version))return {kind:'unavailable'};
 const latest=record.version,download=approvedDownload(platform,record);
 const comparison=installed?compareVersions(latest,installed):null;
 if(installed&&comparison===null)return {kind:'unavailable'};
 if(installed&&comparison<=0)return {kind:'current',latest,installed};
 if(!download)return {kind:'unpublished',latest,installed};
 return {kind:installed?'available':'download',latest,installed,download,sha256:record.sha256};
}
export async function fetchRelease(fetcher=fetch){
 const control=new AbortController();const timer=setTimeout(()=>control.abort(),10000);
 try{
  const r=await fetcher('/native-release.json',{cache:'no-store',credentials:'omit',redirect:'error',signal:control.signal});
  if(!r.ok)throw Error('Update service unavailable');
  const raw=await r.text();if(raw.length>65536)throw Error('Invalid release manifest');
  const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid release manifest');
  return value;
 }finally{clearTimeout(timer);}
}
function noticeKey(app,status){return 'gii-update-notice:'+app.platform+':'+status.latest;}
export function shouldNotify(app,status,storage){
 if(!app||status?.kind!=='available')return false;
 try{return storage?.getItem(noticeKey(app,status))!=='1';}catch{return true;}
}
function rememberNotice(app,status){
 try{localStorage.setItem(noticeKey(app,status),'1');}catch{}
}

const label=p=>p==='windows'?'Windows':'Android';
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
function button(text,fn){const b=make('button',text,'secondary smallbtn');b.type='button';b.addEventListener('click',fn);return b;}
function renderPlatform(parent,platform,installed,manifest){
 const s=releaseStatus(platform,installed,manifest);let line;
 if(s.kind==='current')line='Installed '+installed+' · no newer published release.';
 else if(s.kind==='unpublished')line=(installed?'Installed '+installed+' · ':'')+'Version '+s.latest+' is not available as a verified download yet.';
 else if(s.kind==='available')line='Installed '+installed+' · update '+s.latest+' is available.';
 else if(s.kind==='download')line='Verified release '+s.latest+' is available.';
 else line='Update information unavailable. Try again later.';
 const section=make('section',null,'gryn-update-platform');
 section.append(make('h3',label(platform)),make('p',line));
 if(s.download){
  const a=make('a','Download '+label(platform)+' '+s.latest,'gryn-update-download');a.href=s.download;a.rel='noopener noreferrer';a.target='_blank';
  section.append(a,make('p','SHA-256: '+s.sha256,'gryn-update-hash'));
 }
 parent.append(section);
}
export function mountAppUpdates(){
 const app=installedApp(navigator.userAgent);
 const hint=location.pathname==='/install.html'?new URLSearchParams(location.search):null;
 const hintedPlatform=hint?.get('platform'),hintedVersion=hint?.get('installed');
 const chosen=app||(platforms.includes(hintedPlatform)&&versionParts(hintedVersion)?{platform:hintedPlatform,version:hintedVersion}:null);
 let dialog,content,notice,noticeVersion,loading=false;
 const open=async()=>{
  if(!dialog){
   dialog=make('dialog',null,'gryn-update-dialog');dialog.setAttribute('aria-label','GII CRM updates');
   const head=make('h2','GII CRM updates');content=make('div',null,'gryn-update-content');content.setAttribute('aria-live','polite');
   const footer=make('div',null,'gryn-update-actions');
   footer.append(button('Refresh CRM',()=>{if(confirm('Refresh the CRM? Save any unsaved work first.'))location.reload();}),button('Close',()=>dialog.close()));
   dialog.append(head,content,footer);document.body.append(dialog);
  }
  if(!dialog.open)dialog.showModal();
  if(loading)return;loading=true;content.replaceChildren(make('p','Checking for updates…'));
  try{
   const manifest=await fetchRelease();content.replaceChildren();
   for(const p of (chosen?[chosen.platform]:platforms))renderPlatform(content,p,chosen?.platform===p?chosen.version:null,manifest);
   content.append(make('p','Web changes load when you refresh. A native app icon changes only after the compatible installer is installed; an existing device shortcut may retain the old icon.','gryn-update-help'));
  }catch{content.replaceChildren(make('p','Update check unavailable. Try again when connected.'));}
  finally{loading=false;}
 };
 document.addEventListener('click',e=>{if(e.target.closest('[data-gryn-check-updates]')){e.preventDefault();open();}});
 // Never interrupt work with an automatic dialog. Show a dismissible, once-per-version notice.
 if(app&&/\/(dashboard|staff)\.html$/.test(location.pathname)){
  // Active sessions discover newly available releases without a forced reload.
  // Background tabs do not poll; focus/visibility checks are rate-limited.
  let lastCheck=-Infinity,checking=false;
  const clearNotice=()=>{notice?.remove();notice=null;noticeVersion=null;};
  const checkNotice=async()=>{
   if(document.hidden||checking||Date.now()-lastCheck<60000)return;
   lastCheck=Date.now();checking=true;
   try{
    const status=releaseStatus(app.platform,app.version,await fetchRelease());
    let storage;try{storage=localStorage;}catch{}
    // A withdrawn release or a newer version invalidates a previous banner.
    if(!shouldNotify(app,status,storage)){clearNotice();return;}
    if(notice&&noticeVersion===status.latest)return;
    clearNotice();
    const header=document.querySelector('.shell>header');if(!header)return;
    notice=make('aside',null,'gryn-update-notice');notice.setAttribute('role','status');
    noticeVersion=status.latest;
    const txt=make('span','GII CRM '+status.latest+' is available for '+label(app.platform)+'.');
    const dismiss=()=>{rememberNotice(app,status);clearNotice();};
    notice.append(txt,button('Review update',()=>{dismiss();open();}),button('Dismiss',dismiss));
    header.after(notice);
   }catch{clearNotice();}
   finally{checking=false;}
  };
  checkNotice();
  window.addEventListener('focus',checkNotice);
  document.addEventListener('visibilitychange',checkNotice);
  window.addEventListener('storage',event=>{if(event.key&&event.key.startsWith('gii-update-notice:')){try{if(notice&&localStorage.getItem('gii-update-notice:'+app.platform+':'+noticeVersion)==='1')clearNotice();}catch{}}});
  window.setInterval(checkNotice,15*60*1000);
 }
}
