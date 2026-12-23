import {makeMailSimulation} from './mail-simulation.mjs';
import {showMailBody} from './mail-body.mjs';
import {openDocumentSharing} from './document-sharing.mjs';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function call(path,body){
 if(navigator.onLine===false)throw Error('Offline. Keep this tab open and try again when connected.');
 const start=performance.now();
 let ok=false;
 try{
  const r=await fetch('/api/gryn/staff-mail/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{signal:AbortSignal.timeout?.(path.startsWith('inbox?')?20000:path.startsWith('unread')?15000:window.grynLow?90000:30000)})});
  let d;try{d=await r.json();}catch{throw Error('Email service could not be reached. Please retry.');}
  if(!r.ok)throw Error(d.error||'Email operation failed.');
  ok=true;return d;
 }catch(error){if(error.name==='TimeoutError'&&path.startsWith('inbox?'))throw Error('The mailbox has not responded within 20 seconds. Select Retry loading inbox.');throw error;
 }finally{
  document.dispatchEvent(new CustomEvent('gryn-mail-timing',{detail:{ok,ms:Math.round(performance.now()-start)}}));
 }
}
function previewPDF(details,file){
 const stage=document.createElement('div'),canvas=document.createElement('canvas'),label=document.createElement('span');
 const prev=document.createElement('button'),next=document.createElement('button');
 prev.type=next.type='button';prev.textContent='Previous page';next.textContent='Next page';
 label.setAttribute('role','status');stage.append(canvas,prev,label,next);details.append(stage);
 let number=1;
 async function render(){
  prev.disabled=next.disabled=true;label.textContent='Loading page…';
  let task;
  try{
   const pdfjs=await import('/vendor/pdf.min.mjs');
   pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs';
   task=pdfjs.getDocument({data:Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)),isEvalSupported:false,enableXfa:false,maxImageSize:8000000});
   const doc=await task.promise;
   if(!stage.isConnected)return;
   const page=await doc.getPage(number),base=page.getViewport({scale:1});
   const viewport=page.getViewport({scale:Math.min(2,1200/base.width,1600/base.height)});
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   canvas.setAttribute('aria-label',file.name+' · page '+number);
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   label.textContent='Page '+number+' of '+doc.numPages;
   prev.disabled=number===1;next.disabled=number===doc.numPages;
  }catch{label.textContent='Preview unavailable. Select the filename to download.';}finally{await task?.destroy();}
 }
 prev.onclick=()=>{number--;render();};next.onclick=()=>{number++;render();};render();
}
const imageTypes = new Set(['image/jpeg','image/png','image/gif','image/webp']);
const previewTypes = new Set([...imageTypes,'application/pdf','text/plain']);
function logMailWork(mailEvent,ref){
 fetch('/api/gryn/modules/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mailEvent,ref}),keepalive:true}).catch(()=>{});
}
function showAttachments(container,files,fileToProfile,sample,ref){
 if(!files?.length)return;
 const heading=document.createElement('h4');
 heading.textContent='Attachments ('+files.length+')';
 container.append(heading);
 for(const file of files){
  const group=document.createElement('article');
  group.className='mail-file';
  const title=document.createElement('strong');
  title.textContent=file.name||'Attachment';
  group.append(title);
  const format=document.createElement('small');
  const extension=String(file.name||'').match(/\.([a-z\d]{1,8})$/i)?.[1]?.toUpperCase()||'File';
  format.textContent=extension+(Number.isFinite(file.size)?' · '+Math.max(1,Math.ceil(file.size/1024))+' KB':'');
  group.append(format);
  if(typeof file.data!=='string'){
   const fallback=document.createElement('p');
   fallback.textContent='Open this attachment in webmail.';
   group.append(fallback);
   container.append(group);
   continue;
  }
  const controls=document.createElement('div');
  controls.className='mail-file-actions';
  const link=document.createElement('a');
  link.textContent='Download';
  link.download=file.name||'Attachment';
  link.href='data:application/octet-stream;base64,'+file.data;
  controls.append(link);
  if(!sample)link.addEventListener('click',()=>logMailWork('Attachment download requested',ref+':'+files.indexOf(file)));
  if(!sample){
   const share=document.createElement('button');
   share.type='button';share.textContent='Share in CRM';
   share.onclick=()=>openDocumentSharing(file);
   controls.append(share);
  }
  if(!sample&&fileToProfile&&/\.(pdf|docx|pptx|txt|jpe?g|png)$/i.test(file.name)){
   const save=document.createElement('button');
   save.type='button';save.textContent='Save to student profile';
   save.onclick=()=>fileToProfile(file);
   controls.append(save);
  }
  if(previewTypes.has(file.preview)){
   const open=document.createElement('button');
   open.type='button';open.textContent='Open attachment';
   open.setAttribute('aria-label','Open attachment '+(file.name||''));
   controls.prepend(open);
   const preview=document.createElement('div');
   preview.className='mail-file-preview';
   preview.hidden=true;
   let loaded=false;
   open.setAttribute('aria-expanded','false');
   open.onclick=()=>{
    preview.hidden=!preview.hidden;
    open.setAttribute('aria-expanded',String(!preview.hidden));
    open.textContent=preview.hidden?'Open attachment':'Close preview';
    if(preview.hidden||loaded)return;
    if(!sample)logMailWork('Attachment preview opened',ref+':'+files.indexOf(file));
    loaded=true;
    if(imageTypes.has(file.preview)){
     const image=document.createElement('img');
     image.alt=file.name;image.src='data:'+file.preview+';base64,'+file.data;
     image.onerror=()=>{preview.textContent='Image preview unavailable. Use Download to open the file.';};
     preview.append(image);
    }else if(file.preview==='application/pdf'){
     previewPDF(preview,file);
    }else{
     try{
      const pre=document.createElement('pre');
      pre.textContent=new TextDecoder().decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)));
      preview.append(pre);
     }catch{preview.textContent='Text preview unavailable. Use Download to open the file.';}
    }
   };
   group.append(controls,preview);
  }else group.append(controls);
  container.append(group);
 }
}
async function encodeMailFiles(files){
 return Promise.all(files.map(async file=>{
  const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {name:file.name,data:btoa(binary)};
 }));
}
const paths={
 inbox:'M3 4h18v16H3z M3 13h5l2 3h4l2-3h5',
 starred:'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z',
 sent:'M2 3l20 9-20 9 3-9z M5 12h17',
 drafts:'M5 2h10l4 4v16H5z M15 2v5h4 M9 12h6 M9 16h4',
 archive:'M3 3h18v5H3z M5 8v12h14V8 M12 10v7m-3-3 3 3 3-3',
 spam:'M8 2h8l6 6v8l-6 6H8l-6-6V8z M12 7v6m0 3v1',
 trash:'M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7m4 0v-7',
 compose:'M4 16l13-13 4 4L8 20l-5 1z M14 6l4 4',
 find:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
 reload:'M20 10a8 8 0 1 0 0 5 M20 4v6h-6',
 prev:'M15 6l-6 6 6 6',next:'M9 6l6 6-6 6',
 unread:'M3 5h18v14H3z M3 6l9 7 9-7',read:'M3 9l9-7 9 7v12H3z M3 9l9 6 9-6',
 activity:'M3 12h5l3-9 3 18 3-9h4',setup:'M3 7h5m4 0h9M3 17h10m4 0h4 M8 5h4v4H8z M13 15h4v4h-4z',
 menu:'M3 6h18 M3 12h18 M3 18h18',clear:'M6 6l12 12M6 18L18 6'
};
const icon=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const folders={inbox:'Inbox',starred:'Starred',sent:'Sent',drafts:'Drafts',archive:'Archive',spam:'Spam',trash:'Trash'};
const tool=(id,label,key=id)=>`<button type="button" data-tool="${id}" title="${label}" aria-label="${label}">${icon(key)}</button>`;
export const emailPage=()=>`<section id="staffEmailWorkspace" class="gm">

<div class="gm-top">${tool('menu','Toggle folders')}<strong role="heading" aria-level="1">Mail</strong>
<form role="search" data-sensitive="true"><button aria-label="Search folder">${icon('find')}</button>
<input type="search" maxlength="168" placeholder="Search mail" aria-label="Search current folder" autocomplete="off">
${tool('clear','Clear search')}${tool('options','Search options','setup')}</form>
<span data-account></span><button data-email-page="setup" hidden title="Manage staff mailboxes" aria-label="Manage staff mailboxes">${icon('setup')}</button></div>
<div data-options hidden><span>Search this folder with from:, to:, subject: or "exact phrase".</span>
<button data-filter="is:unread">Unread</button><button data-filter="is:read">Read</button><button data-filter="is:starred">Starred</button></div>
<div data-mail-notices></div><div class="gm-grid"><div class="gm-side"><button data-email-page="compose">${icon('compose')}Compose</button>
${Object.entries(folders).map(([key,name])=>`<button data-folder="${key}">${icon(key)}${name}${key==='inbox'?'<span data-inbox-unread aria-label="Unread count unavailable" title="Total unread inbox messages">—</span>':''}</button>`).join('')}
<button data-email-page="activity">${icon('activity')}Work activity</button></div>
<div class="gm-paper"><div data-mail-status role="status">Loading mailbox…</div><div data-mail-content></div></div></div>
<div data-dock hidden></div></section>`;
export async function mountEmail(root,fileToProfile){
const $=s=>root.querySelector(s),pane=$('[data-mail-content]'),status=$('[data-mail-status]'),dock=$('[data-dock]'),search=$('[type=search]');
let mailboxId='',isSample=false;
let requestMail=(path,body)=>!mailboxId||path==='status'||path==='activity'?call(path,body):body?call(path,{...body,mailboxId}):call(path+(path.includes('?')?'&':'?')+'mailboxId='+encodeURIComponent(mailboxId));
let info,busy=false,draft=null,folder='inbox',query='',history=[],cursor=null,epoch=0;
let unreadCount=null,lastMutationAt=0,unreadSeq=0,unreadTimer,pollTimer;
const countBadge=$('[data-inbox-unread]');
function setUnread(value){unreadCount=Number.isSafeInteger(value)&&value>=0?value:null;countBadge.textContent=unreadCount===null?'—':String(unreadCount);countBadge.setAttribute('aria-label',unreadCount===null?'Unread count unavailable':unreadCount+' unread inbox messages');}
function publishInboxState(detail={}){document.dispatchEvent(new CustomEvent('gryn-mail-inbox-state',{detail:{mailboxId,unreadCount,...detail}}));}
async function refreshUnread(){if(!root.isConnected||!info?.connected||!info?.networkEnabled||document.hidden||navigator.onLine===false)return;const seq=++unreadSeq,box=mailboxId;try{const d=await requestMail('unread');if(root.isConnected&&box===mailboxId&&seq===unreadSeq){setUnread(d.unreadCount);publishInboxState();}}catch{if(root.isConnected&&box===mailboxId&&seq===unreadSeq)setUnread(null);}}
function scheduleUnread(){clearTimeout(unreadTimer);unreadTimer=setTimeout(refreshUnread,500);}
function confirmedChange(m,action,openedFolder,result){lastMutationAt=Date.now();unreadSeq++;const removed=openedFolder==='inbox'&&['read','archive','spam','trash'].includes(action);const change={uid:m.uid,uidValidity:m.uidValidity,removed};if(Number.isSafeInteger(result?.unreadCount)){setUnread(result.unreadCount);publishInboxState(change);return;}if(unreadCount!==null){let delta=0;if(openedFolder==='inbox'){if(action==='read'&&!m.seen)delta=-1;if(action==='unread'&&m.seen)delta=1;if(['archive','spam','trash'].includes(action)&&!m.seen)delta=-1;}else if(action==='inbox'&&!m.seen)delta=1;if(delta)setUnread(Math.max(0,unreadCount+delta));}publishInboxState(change);scheduleUnread();}
const countEvents=new AbortController();
document.addEventListener('gryn-inbox-total',event=>{const d=event.detail;if(!mailboxId&&root.isConnected&&d?.startedAt>=lastMutationAt&&Number.isSafeInteger(d.unreadCount)){unreadSeq++;setUnread(d.unreadCount);}}, {signal:countEvents.signal});
function pollUnread(){if(root.isConnected&&mailboxId&&!busy)refreshUnread();if(root.isConnected)pollTimer=setTimeout(pollUnread,60000);}
pollTimer=setTimeout(pollUnread,60000);
const layout=()=>root.classList.toggle('compact',root.clientWidth<760);
layout();
const resize=new ResizeObserver(layout);
resize.observe(root);
const removal=new MutationObserver(()=>{if(!root.isConnected){resize.disconnect();removal.disconnect();countEvents.abort();clearTimeout(pollTimer);clearTimeout(unreadTimer);}});
removal.observe(document.body,{subtree:true,childList:true});
const summaries=new Map();
async function folderPage(options,useRecent){
 const key=options.toString(),saved=summaries.get(key);
 if(useRecent&&saved&&Date.now()-saved.at<30000)return {...saved.page,unreadCount:undefined};
 const page=await requestMail('inbox?'+key);
 if(summaries.size>=3)summaries.delete(summaries.keys().next().value);
 summaries.set(key,{at:Date.now(),page});
 return page;
}
const source=()=>folder==='starred'?'inbox':folder;
const params=()=>new URLSearchParams({folder:source(),order:'latest',q:(folder==='starred'?'is:starred ':'')+query});
function highlight(){
 for(const b of root.querySelectorAll('[data-folder]'))b.setAttribute('aria-current',String(b.dataset.folder===folder));
 search.placeholder=folder==='inbox'?'Search mail':'Search '+folders[folder];
}
async function guard(fn){if(busy){status.textContent='Please wait for the current action to finish.';return;}
 busy=true;try{await fn();}catch(e){status.textContent=e.message;if(!dock.hidden)dock.querySelector('[data-send-status]').textContent=e.message;}finally{busy=false;}}
function ready(){if(!info?.connected||!info.networkEnabled)throw Error(!info?.networkEnabled?'This test site does not send or read cPanel email. Operations can save secure setup here; connection testing happens on the enabled Cloudflare backend.':'Your mailbox is not connected. Ask Operations to configure and test it.');}
const mailDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'});
function dateLabel(value){
 const timestamp=Date.parse(value);
 return Number.isFinite(timestamp)?mailDate.format(timestamp):'';
}
function headerRows(fields){return fields.filter(([,v])=>v).map(([k,v])=>`<dt>${E(k)}</dt><dd>${E(v)}</dd>`).join('');}
function messageRow(m){
 const who=['sent','drafts'].includes(folder)?'To: '+(m.to||'Undisclosed'):m.name||m.from;
 return `<div class="gm-row" data-seen="${Boolean(m.seen)}">
 <input type="checkbox" aria-label="Select ${E(m.subject)}">
 <button data-mark aria-label="Toggle star" aria-pressed="${Boolean(m.starred)}">${icon('starred')}</button>
 <button data-mail-open="${E(m.uid)}"><span class="mail-sender">${E(who)}</span>
 <span class="mail-subject">${E(m.subject||'(No subject)')}</span><small>${E(dateLabel(m.date))}</small></button></div>`;
}
async function list(before=null,trail=[],pending=null,advance=false,useRecent=false){
 ready();status.textContent='Loading '+folders[folder]+'…';
 const request=++epoch,options=params(),startedAt=Date.now();
 if(before)options.set('before',before);
 if(!advance)pane.replaceChildren();
 const result=pending?await pending:await folderPage(options,useRecent).then(data=>({data}),error=>({error}));
 if(request!==epoch||!root.isConnected)return;
 if(result.error){
  if(!advance){const retry=document.createElement('button');retry.type='button';retry.textContent='Retry loading '+folders[folder];retry.onclick=()=>guard(()=>list(before,trail));pane.replaceChildren(retry);}
  throw result.error;
 }
 const data=result.data;
 if(startedAt>=lastMutationAt&&Number.isSafeInteger(data.unreadCount)){unreadSeq++;setUnread(data.unreadCount);publishInboxState();}else if(unreadCount===null)scheduleUnread();
 if(data.folder!==source())throw Error('Install the matching mail service update to enable folders and search.');
 cursor=before;history=trail;highlight();
 const actions=['archive','spam','trash',...(source()==='inbox'?[]:['inbox'])].filter(a=>a!==source());
 const labels={archive:'Archive',spam:'Spam',trash:'Delete',inbox:'Restore to inbox',read:'Mark read',unread:'Mark unread'};
 pane.innerHTML=`<div class="mail-split"><div class="mail-index">
 <div class="gm-bar"><input type="checkbox" data-all aria-label="Select page">${tool('reload','Refresh')}
 <strong>${folders[folder]}</strong><div data-bulk hidden>${[...actions,'read','unread'].map(k=>tool(k,labels[k])).join('')}</div>
 <span>${data.messages.length?trail.length*20+1+'–'+(trail.length*20+data.messages.length):'0'}</span>
 ${tool('prev','Newer')}${tool('next','Older')}</div>
 <div class="gm-list">${data.messages.map(messageRow).join('')||'<p>No messages found.</p>'}</div></div>
 <article data-email-reader tabindex="-1" aria-label="Message"></article></div>`;
 status.textContent='';
 const split=$('.mail-split'),reader=$('[data-email-reader]'),all=$('[data-all]'),rows=[...split.querySelectorAll('.gm-row')];
 const checked=()=>rows.filter(row=>row.querySelector('input').checked);
 const sync=()=>{
   const n=checked().length;all.checked=n>0&&n===rows.length;all.indeterminate=n>0&&n<rows.length;
   $('[data-bulk]').hidden=!n;
   $('.gm-bar').classList.toggle('selecting',n>0);
   for(const row of rows)row.classList.toggle('selected',row.querySelector('input').checked);
 };
 all.disabled=!rows.length;
 all.onchange=()=>{for(const row of rows)row.querySelector('input').checked=all.checked;sync();};
 const run=(id,fn,disabled=false)=>{const b=$('[data-tool="'+id+'"]');b.disabled=disabled;b.onclick=()=>guard(fn);};
 run('prev',()=>list(trail.at(-1),trail.slice(0,-1),null,false,true),!trail.length);
 run('next',()=>list(data.before,[...trail,before]),!data.before);
 run('reload',()=>list(cursor,history));
 async function change(m,action,openedFolder=source()){summaries.clear();const box=mailboxId;const result=await requestMail('action',{uid:m.uid,uidValidity:m.uidValidity,folder:openedFolder,action});if(root.isConnected&&box===mailboxId)confirmedChange(m,action,openedFolder,result);return result;}
 for(const action of [...actions,'read','unread'])run(action,async()=>{
  const items=checked().map(r=>data.messages[rows.indexOf(r)]);
  if(actions.includes(action)&&!confirm(labels[action]+' · '+items.length+' message(s)?'))return;
  let count=0,error='';
  for(const m of items){
   try{await change(m,action);count++;}catch(e){error=e.message;break;}
  }
  await list(cursor,history);
  status.textContent=count+' of '+items.length+' updated. '+error;
 });
 rows.forEach((row,i)=>{
  const message=data.messages[i],star=row.querySelector('[data-mark]');
  row.querySelector('input').onchange=sync;
  star.onclick=()=>guard(async()=>{
   await change(message,message.starred?'unstar':'star');message.starred=!message.starred;
   star.setAttribute('aria-pressed',String(message.starred));
   if(folder==='starred'||query)await list(cursor,history);
  });
  row.querySelector('[data-mail-open]').onclick=()=>open(row,message);
 });
 // A page-local cache avoids another IMAP login on a quick revisit.
 const recent=new Map();
 async function readMessage(message){
  const key=mailboxId+':'+source()+':'+message.uidValidity+':'+message.uid;
  const hit=recent.get(key);
  if(hit&&Date.now()-hit.at<60000)return {...hit.data,starred:message.starred};
  const data=await requestMail('message?folder='+source()+'&uid='+encodeURIComponent(message.uid)+'&uidValidity='+encodeURIComponent(message.uidValidity));
  if(!data.attachments?.length){
   if(recent.size>=3)recent.delete(recent.keys().next().value);
   recent.set(key,{at:Date.now(),data});
  }
  return data;
 }
 let selection=0;
 if(advance&&rows.length)await open(rows[0],data.messages[0]);
 function back(row){
  selection++;
  split.classList.remove('mail-reading');
  if(folder==='starred'||query)guard(()=>list(cursor,history));else row.querySelector('[data-mail-open]').focus();
 }
 async function open(row,message){
  const request=++selection,openedFolder=source();
  for(const button of split.querySelectorAll('[data-mail-open]'))button.setAttribute('aria-pressed',String(row.contains(button)));
  split.classList.add('mail-reading');
  reader.innerHTML='<button type="button" data-back>← Message list</button><p role="status">Opening email…</p>';
  reader.querySelector('[data-back]').onclick=()=>back(row);
  reader.focus({preventScroll:true});
  reader.scrollIntoView({block:'start'});
  try{
   const m=await readMessage(message);
   if(request!==selection||!reader.isConnected)return;
   const actionButton=(label,attribute)=>`<button type="button" ${attribute}>${label}</button>`;
   const moves=actions.map(key=>actionButton(labels[key],`data-action="${key}"`)).join('');
   reader.innerHTML=`<section class="mail-command-bar" aria-label="Message toolbar">
   <button type="button" data-back aria-label="Return to message list">← List</button>
   <div class="mail-command-group" role="group" aria-label="Respond">
   ${actionButton('Reply','data-reply')}
   ${actionButton('Reply all','data-reply-all')}
   ${actionButton('Forward','data-forward')}
   </div><div class="mail-command-group" role="group" aria-label="Organise">${moves}</div>
   <details class="mail-more"><summary>More</summary><div class="mail-more-options">
   <button type="button" data-star aria-pressed="${Boolean(m.starred)}">${m.starred?'Unstar':'Star'}</button>
   <button type="button" data-action="${row.dataset.seen==='true'?'unread':'read'}">${row.dataset.seen==='true'?'Mark unread':'Mark read'}</button>
   ${source()==='inbox'?'<button type="button" data-handled>Mark read &amp; record as handled</button>':''}
   <button type="button" data-contrast aria-pressed="false">High contrast</button>
   <dl class="mail-headers">${headerRows([['Message ID',m.messageId||'Unavailable'],['X-Mozilla-Status',m.mozillaStatus||'Header absent']])}</dl></div></details>
   </section>
   <div class="mail-message-heading"><h3>${E(m.subject||'(No subject)')}</h3>
   <dl class="mail-headers">${headerRows([['From',[m.name,m.from].filter(Boolean).join(' · ')],['To',m.to||'Undisclosed'],['Cc',m.cc],['Date',m.originalDate||m.date]])}</dl></div>
   <section data-mail-files aria-label="Message attachments"></section>
   ${m.scanReport?'<details><summary>Mail server screening report</summary><pre style="white-space:pre-wrap">'+E(m.scanReport)+'</pre></details>':''}<div class="mail-body">${E(m.text)}</div>
   <div class="gm-footer" role="group" aria-label="Continue reading">
   <button type="button" data-return-inbox>← Back to inbox</button>
   <button type="button" data-read-next>Read next email →</button></div>`;
   showMailBody(reader.querySelector('.mail-body'),m);
   showAttachments(reader.querySelector('[data-mail-files]'),m.attachments,fileToProfile,isSample,openedFolder+':'+m.uidValidity+':'+m.uid);
   reader.querySelector('[data-back]').onclick=()=>back(row);
   const next=reader.querySelector('[data-read-next]'),index=rows.indexOf(row)+1;
   if(index===rows.length&&!data.before){
    next.disabled=true;next.textContent='Last email';
   }
   next.onclick=()=>{
    if(busy)return;
    if(index<rows.length)return open(rows[index],data.messages[index]);
    if(data.before)guard(async()=>{
     next.disabled=true;next.textContent='Loading next email…';
     try{await list(data.before,[...trail,before],null,true);}
     catch(error){next.disabled=false;next.textContent='Retry next email';throw error;}
    });
   };
   reader.querySelector('[data-return-inbox]').onclick=()=>{
    if(busy)return;
    if(folder==='inbox'&&!query)back(row);
    else navigate('inbox');
    root.scrollIntoView({block:'start'});
   };
   const address=String(m.replyTo||m.from||'').trim();
   const others=[...new Set((Array.isArray(m.recipients)?m.recipients:[]).filter(a=>typeof a==='string').map(a=>a.trim().toLowerCase()).filter(Boolean))]
    .filter(a=>a!==String(info.email||'').toLowerCase()&&a!==address.toLowerCase());
   const reply={...m,replyTo:address};
   const replyButton=reader.querySelector('[data-reply]');
   replyButton.disabled=!address;
   replyButton.onclick=()=>compose(reply);
   const replyAll=reader.querySelector('[data-reply-all]');
   replyAll.disabled=!address||!others.length;
   if(replyAll.disabled)replyAll.title='No additional recipients';
   replyAll.onclick=()=>compose(reply,false,others);
   reader.querySelector('[data-forward]').onclick=()=>compose(m,true);
   const toggle=reader.querySelector('[data-action="read"],[data-action="unread"]');
   function markSeen(seen){
    row.dataset.seen=String(seen);message.seen=seen;
    toggle.dataset.action=seen?'unread':'read';toggle.textContent=seen?'Mark unread':'Mark read';
   }
   const contrast=reader.querySelector('[data-contrast]');
   contrast.onclick=()=>contrast.setAttribute('aria-pressed',String(reader.querySelector('.mail-body').classList.toggle('mail-contrast')));
   const star=reader.querySelector('[data-star]');
   star.dataset.action=m.starred?'unstar':'star';
   for(const button of reader.querySelectorAll('[data-action]'))button.onclick=()=>guard(async()=>{
    const action=button.dataset.action;
    if(actions.includes(action)&&!confirm((action==='trash'?'Move this message to Trash':labels[action])+'?'))return;
    await change(message,action,openedFolder);
    if(actions.includes(action)){if(row.isConnected)row.remove();if(request!==selection)return;await list(cursor,history);return;}
    if(action==='star'||action==='unstar'){
     const active=action==='star';message.starred=active;row.querySelector('[data-mark]').setAttribute('aria-pressed',String(active));button.dataset.action=active?'unstar':'star';button.textContent=active?'Unstar':'Star';button.setAttribute('aria-pressed',String(active));
    }else{
     markSeen(action==='read');
    }
   });
   if(source()==='inbox')reader.querySelector('[data-handled]').onclick=()=>guard(async()=>{
    summaries.clear();const outcome=await requestMail('handled',{reference:m.uidValidity+':'+m.uid});confirmedChange(message,'read',openedFolder,outcome);
    markSeen(true);
    status.textContent='Email marked read and recorded as handled.';
   });
   if(row.dataset.seen!=='true'){
    toggle.disabled=true;
    try{await change(message,'read',openedFolder);markSeen(true);}
    catch{if(request===selection)status.textContent='Message opened. Read status could not be saved. Use Mark read to retry.';}
    finally{toggle.disabled=false;}
   }
  }catch(error){
   if(request!==selection||!reader.isConnected)return;
   const feedback=reader.querySelector('[role=status]')||status;feedback.textContent=error.message;
  }
 }
}
function compose(reply,forward=false,copy=[]){
 try{ready();}catch(e){status.textContent=e.message;return;}
 const wasEdited=!!dock.querySelector('[data-mail-edited]')&&!reply;
 if(reply&&draft&&!confirm('Replace your current email draft?'))return;
 if(reply||!draft){
  const files=[];
  if(forward){
   if(reply.attachments?.length&&!info.attachmentsEnabled){status.textContent='Attachments are disabled. Use webmail to forward these files.';return;}
   for(const item of reply.attachments||[]){
    if(typeof item.data!=='string')continue;
    files.push(new File([Uint8Array.from(atob(item.data),c=>c.charCodeAt(0))],item.name));
   }
   if(files.length!==(reply.attachments||[]).length){
    status.textContent='Some original files could not be retrieved. Reopen the message or forward it from webmail with all attachments.';
    return;
   }
  }
  const subject=reply?.subject||'';
  draft={id:crypto.randomUUID(),from:info.email,cc:copy.join(', '),bcc:'',files,forward,to:forward?'':reply?.replyTo||'',
   subject:forward?(/^Fwd:/i.test(subject)?subject:'Fwd: '+subject):reply?(/^Re:/i.test(subject)?subject:'Re: '+subject):'',
   text:forward?['','Forwarded message','From: '+reply.from,'Date: '+(reply.originalDate||reply.date),'Subject: '+subject,'',reply.text].join('\n'):'',
   reply:reply&&!forward?{folder:source(),uid:reply.uid,uidValidity:reply.uidValidity}:null};
 }
 reply=draft.reply;const id=draft.id;dock.hidden=false;dock.className='';dock.innerHTML=`<div class="gm-title"><strong>${reply?'Reply':draft.forward?'Forward':'New message'}</strong><button type="button" data-mini aria-label="Minimise or restore">−</button><button type="button" data-expand aria-label="Toggle full screen">↗</button><button type="button" data-close aria-label="Close and keep in this view">×</button></div><form data-sensitive="true" autocomplete="off"><label>From · verified mailbox<input readonly name="from" type="email" required value="${E(draft.from)}"></label><small id="recipient-help">Enter up to 40 recipients across To, Cc and Bcc. Separate addresses with commas or semicolons.</small><label>To<input name="to" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" required value="${E(draft.to)}" ${reply?'readonly':''}></label><details data-copy ${draft.cc||draft.bcc?'open':''}><summary>Cc &amp; Bcc</summary><label>Cc<input name="cc" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" value="${E(draft.cc)}"></label><label>Bcc<input name="bcc" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" value="${E(draft.bcc)}"></label></details><label>Subject<input name="subject" required maxlength="250" value="${E(draft.subject)}"></label><details class="mail-more"><summary>Message details</summary><dl class="mail-headers">${headerRows([['Date','Set when sent'],['Message ID','<'+id+'@grynindexedu.com>'],['X-Mozilla-Status','Incoming header only']])}</dl></details><label class="body-label">Message<textarea name="text" required maxlength="50000" rows="7">${E(draft.text)}</textarea></label>${info.attachmentsEnabled?'<label>Attach files<input type="file" multiple data-mail-upload></label><small>Up to 8 files, 2 MiB total.</small><div data-selected-files></div>':''}<button type="submit" class="primary">${reply?'Send reply':'Send email'}</button><button data-discard type="button">Discard</button><small>Local draft clears when you leave Mail or reload.</small><div data-send-status role="status"></div></form>`;
 const composeForm=dock.querySelector('form');if(isSample)composeForm.querySelector('[type=submit]').textContent='Send test email';if(wasEdited)composeForm.dataset.mailEdited='true';
 dock.querySelector('[data-mini]').onclick=()=>dock.classList.toggle('mini');
 dock.querySelector('[data-expand]').onclick=()=>{dock.classList.remove('mini');dock.classList.toggle('expanded');};
 dock.querySelector('[data-close]').onclick=()=>{dock.hidden=true;status.textContent='Draft kept in this view. Select Compose to reopen.';};
 dock.querySelector('[data-discard]').onclick=()=>{if(confirm('Discard draft?')){draft=null;dock.hidden=true;dock.replaceChildren();status.textContent='Draft discarded.';}};
 composeForm.elements[reply?'text':'to'].focus();
 for(const name of ['to','cc','bcc']){
  const input=composeForm.elements[name];
  input.addEventListener('input',()=>input.setCustomValidity(''));
  input.addEventListener('paste',event=>{
   const pasted=event.clipboardData?.getData('text');
   if(!pasted||!/[\r\n]/.test(pasted)||input.readOnly)return;
   event.preventDefault();input.setRangeText(pasted.replace(/[\r\n]+/g,', '),input.selectionStart,input.selectionEnd,'end');
   input.dispatchEvent(new Event('input',{bubbles:true}));
  });
 }
 const picker=composeForm.querySelector('[data-mail-upload]');
 if(picker){
  const selected=composeForm.querySelector('[data-selected-files]');
  function drawFiles(){selected.replaceChildren();for(const file of draft.files){
   const button=document.createElement('button');button.type='button';button.textContent='Remove '+file.name;
   button.onclick=()=>{draft.files=draft.files.filter(item=>item!==file);drawFiles();};selected.append(button);
  }}
  picker.onchange=()=>{
   const files=[...draft.files,...picker.files];picker.value='';
   if(files.length>8||files.reduce((n,f)=>n+f.size,0)>2*1024*1024){dock.querySelector('[data-send-status]').textContent='Choose up to 8 files totalling 2 MiB or less.';return;}
   draft.files=files;composeForm.dataset.mailEdited='true';drawFiles();status.textContent='';
  };drawFiles();
 }
 composeForm.oninput=()=>{composeForm.dataset.mailEdited='true';Object.assign(draft,Object.fromEntries(new FormData(composeForm)));};composeForm.onsubmit=e=>{e.preventDefault();e.stopPropagation();const f=e.currentTarget;if(!f.reportValidity())return;guard(async()=>{const b=Object.fromEntries(new FormData(f));const unique=new Set();
 for(const name of ['to','cc','bcc']){
  const input=f.elements[name],addresses=String(b[name]).split(/[;,]/).map(v=>v.trim()).filter(Boolean);
  const invalid=addresses.find(v=>v.length>254||!/^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+)@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v));
  if(invalid||name==='to'&&!addresses.length){
   composeForm.querySelector('[data-copy]').open=true;input.setCustomValidity(invalid?'Check this email address: '+invalid:'Enter at least one To address.');
   input.reportValidity();return;
  }
  b[name]=addresses.filter(v=>{const key=v.toLowerCase();if(unique.has(key))return false;unique.add(key);return true;}).join(', ');
 }
 if(unique.size>40){dock.querySelector('[data-send-status]').textContent='Choose up to 40 recipients across To, Cc and Bcc.';return;}
 dock.inert=true;try{if(draft.files.length>8||draft.files.reduce((n,file)=>n+file.size,0)>2097152)throw Error('This forward exceeds the CRM attachment limit. Remove individual files or use webmail to forward all of them.');const attachments=await encodeMailFiles(draft.files);summaries.clear();const box=mailboxId,payload={...b,id,attachments,...(draft.forward?{forward:true}:{}),...(reply?{reply:{folder:reply.folder,uid:reply.uid,uidValidity:reply.uidValidity}}:{})};const result=await requestMail('send',payload);draft=null;dock.hidden=true;dock.replaceChildren();status.textContent=isSample?'Test email saved to Sample Sent. No email was sent.':result.sentCopySaved?'Email accepted, saved in Sent and work recorded.':'Email accepted and work recorded. Sent copy could not be saved. Do not resend.';if(!isSample&&!result.sentCopySaved){const retry=document.createElement('button');retry.type='button';retry.textContent='Retry saving Sent copy';status.append(' ',retry);retry.onclick=()=>guard(async()=>{retry.disabled=true;try{if(box!==mailboxId)throw Error('Switch to the original mailbox first.');const outcome=await requestMail('send',payload);status.textContent=outcome.sentCopySaved?'Sent copy saved. Email was not resent.':'Email already accepted. Sent copy still unavailable; check webmail.';if(!outcome.sentCopySaved){status.append(' ',retry);retry.disabled=false;}}catch(e){status.textContent='Sent copy retry unavailable. Email was already accepted; do not resend.';status.append(' ',retry);retry.disabled=false;}});}}finally{dock.inert=false;}});};}
async function activity(){epoch++;const d=await requestMail('activity');pane.innerHTML=`<h3>Email work activity</h3><h4>Accessible team summary · last ${E(d.periodDays)} days</h4><div class="tablewrap"><table><thead><tr><th>Staff</th><th>Activity</th><th>Count</th></tr></thead><tbody>${(d.summary||[]).map(x=>`<tr><td>${E(x.name)}</td><td>${E(x.kind)}</td><td>${E(x.count)}</td></tr>`).join('')||'<tr><td colspan="3">No email work recorded.</td></tr>'}</tbody></table></div><h4>Your recent activity</h4>${d.activity.map(x=>`<p><strong>${E(x.kind)}</strong> · ${E(new Date(x.at).toLocaleString())}</p>`).join('')||'<p>No email work recorded yet.</p>'}`;status.textContent='Email activity loaded.';}

function navigate(next,term=''){
 guard(async()=>{ready();const reuse=folder!==next&&!term;folder=next;query=term;search.value=term;highlight();root.classList.remove('show-folders');$('[data-options]').hidden=true;await list(null,[],null,false,reuse);});
}
$('[role=search]').onsubmit=e=>{e.preventDefault();navigate(folder,search.value.trim());};
$('[data-tool=options]').onclick=()=>{const o=$('[data-options]');o.hidden=!o.hidden;};
$('[data-tool=clear]').onclick=()=>navigate(folder);
$('[data-tool=menu]').onclick=()=>root.classList.toggle(root.clientWidth<760?'show-folders':'collapsed');
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.filter)return navigate(folder,b.dataset.filter);
 if(b.dataset.folder)return navigate(b.dataset.folder);
 if(b.dataset.emailPage==='setup')return guard(()=>openStaffMailSetup());
 if(b.dataset.emailPage==='compose')return guard(()=>{root.classList.remove('show-folders');compose();});
 if(b.dataset.emailPage==='activity')return guard(()=>{root.classList.remove('show-folders');return activity();});
});
// Both authenticated requests can start together. Show data only after status confirms access.
const initialEpoch=epoch;
const inboxRequest=folderPage(params(),false).then(data=>({data}),error=>({error}));
try{info=await requestMail('status');if(!root.isConnected)return;$('[data-account]').textContent=info.email;highlight();root.querySelector('[data-email-page="setup"]').hidden=!info.canManage;
 if(info.shared?.length){
 const home=info,select=document.createElement('select');select.setAttribute('aria-label','Choose mailbox');select.style.cssText='max-width:min(100%,300px);min-width:0';
 select.innerHTML='<option value="">'+E(home.email)+'</option>'+home.shared.map(x=>'<option value="'+E(x.id)+'">'+E(x.email)+'</option>').join('');
 const line=document.createElement('label');line.style.cssText='display:flex;gap:8px;align-items:center;padding:8px;flex-wrap:wrap';line.append('Mailbox',select);root.querySelector('.gm-top').after(line);
 select.onchange=()=>{if(busy||draft){select.value=mailboxId;status.textContent='Finish the current action or discard your draft before switching.';return;}
 mailboxId=select.value;unreadSeq++;clearTimeout(unreadTimer);setUnread(null);const shared=home.shared.find(x=>x.id===mailboxId);info=shared?{...home,...shared,connected:true,configured:true}:home;epoch++;summaries.clear();folder='inbox';query='';search.value='';cursor=null;history=[];pane.replaceChildren();highlight();$('[data-account]').textContent=info.email;guard(()=>list());};
 }
 if(Array.isArray(info.sampleMessages)){
  isSample=true;
  requestMail=makeMailSimulation(info.sampleMessages);
  root.dataset.mailSimulation='';
  $('[data-account]').textContent='Sample mailbox';
 }else if(info.readOnly)root.dataset.sampleMailbox='';status.textContent=isSample?'Sample mailbox · Actions are simulated':info.readOnly?'Sample mailbox · Read only':info.connected&&info.networkEnabled?'Connected · '+info.email:(info.configured?'Mailbox settings saved · ':'Not connected · ')+info.email+(info.networkEnabled?'':' · Provider connections are disabled in this test environment.');if(epoch!==initialEpoch)return;if(info.connected&&info.networkEnabled)await list(null,[],isSample?null:inboxRequest);else pane.innerHTML='<p>Your existing cPanel mailbox will appear here after Operations saves, tests and enables its connection. CRM sign-in passwords are separate from mailbox passwords.</p>';}catch(e){status.textContent=e.message;}}
export async function openStaffMailSetup(initialId=''){
 let d=await call('settings'),busy=false,selected=typeof initialId==='string'?initialId:'',term='',changed=false;
 const el=document.createElement('dialog');el.id='staffMailSetup';el.style.cssText='width:min(760px,94vw);max-height:90dvh;overflow:auto;padding:clamp(14px,3vw,28px);border:0;border-radius:18px';
 el.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2 style="margin:0">Staff Email Management</h2><button type="button" class="secondary smallbtn" data-close>Close</button></div><p role="status" style="position:sticky;top:0;background:inherit;z-index:1;font-weight:600"></p><div data-body></div>';
 document.body.append(el);
 const main=el.querySelector('[data-body]'),status=el.querySelector('[role=status]');
 const safe=()=>!busy&&(!changed||confirm('Discard unsaved mailbox changes?'));
 el.querySelector('[data-close]').onclick=()=>{if(safe())el.close()};
 el.oncancel=e=>{if(!safe())e.preventDefault()};el.onclose=()=>el.remove();
 const state=a=>a.matches===false?'Address changed':!a.configured?'Not configured':a.enabled&&a.imapVerified&&a.smtpVerified?'Enabled':a.imapVerified&&a.smtpVerified?'Ready to enable':'Needs verification';
 const btn=(k,label,off=false)=>'<button type="button" class="secondary smallbtn" data-do="'+k+'" '+(off?'disabled':'')+'>'+label+'</button>';
 function render(){
  changed=false;const a=d.accounts.find(v=>v.actor===selected);
  if(!a){
   const sorted=[...d.accounts].sort((a,b)=>Number(state(a)==='Enabled')-Number(state(b)==='Enabled')||a.name.localeCompare(b.name));
   main.innerHTML='<p>'+sorted.filter(x=>state(x)==='Enabled').length+' of '+sorted.length+' enabled · Select a staff member to manage their existing company mailbox.</p><label>Find a staff member<input type="search" placeholder="Name or email" value="'+E(term)+'"></label><div data-list></div>';
   const rows=()=>{const list=sorted.filter(x=>(x.name+' '+x.email).toLowerCase().includes(term.toLowerCase().trim()));
   main.querySelector('[data-list]').innerHTML=list.map(x=>'<button type="button" class="secondary" data-target="'+E(x.actor)+'" style="display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;margin:8px 0;white-space:normal"><span style="overflow-wrap:anywhere"><strong>'+E(x.name)+'</strong><br><small>'+E(x.email)+'</small></span><span>'+state(x)+' ›</span></button>').join('')||'<p>No matching company mailbox.</p>';};
   main.querySelector('input').oninput=e=>{term=e.target.value;rows()};rows();return;
  }
  const valid=a.configured&&a.matches!==false,verified=valid&&a.imapVerified&&a.smtpVerified;
  main.innerHTML=btn('back','‹ All staff')+'<h3>'+E(a.name)+'</h3><p style="overflow-wrap:anywhere">'+E(a.email)+' · <strong>'+state(a)+'</strong></p>'+
  (a.eligible===false?'<p>Check staff account status and Email menu permission before use.</p>':'')+
  '<form data-one data-sensitive="true" autocomplete="off"><label>Existing cPanel mailbox password<input type="password" required name="password" autocomplete="new-password" maxlength="1024"></label><p>Saving changes only this CRM connection. Test and enable it after saving. The CRM login password stays unchanged.</p><button type="submit" class="primary">'+(valid?'Update saved password':'Save mailbox connection')+'</button></form>'+
  '<section class="panel"><h3>Connection checks</h3><p>'+E(d.host)+'</p><p>Incoming · IMAP 993 · '+(valid&&a.imapVerified?'Verified':'Unverified')+'</p><p>Outgoing · SMTP 465 · '+(valid&&a.smtpVerified?'Verified':'Unverified')+'</p><p>Testing sends a self-test email to this mailbox.</p><div style="display:flex;flex-wrap:wrap;gap:8px">'+btn('test',a.enabled?'Retest connection':'Test login & send self-test email',!valid||!d.networkEnabled)+btn('enable','Enable mailbox',!verified||a.enabled||!d.networkEnabled)+btn('disable','Disable access',!a.enabled)+'</div></section>'+
  (a.department&&d.canDelegate?'<details class="panel"><summary>Department access · '+a.delegates.length+' assigned</summary><p>Selected staff can read, organise and send from this mailbox using their own CRM sign-in. Unselect a name and save to revoke access.</p><form data-grants data-sensitive="true">'+d.accounts.filter(x=>x.actor!==a.actor&&x.eligible).map(x=>'<label style="display:flex;gap:10px;padding:6px;align-items:center"><input style="width:auto" type="checkbox" name="delegate" value="'+E(x.actor)+'" '+(a.delegates.includes(x.actor)?'checked':'')+'>'+E(x.name)+' · '+E(x.email)+'</label>').join('')+'<button class="primary">Save department access</button></form></details>':'');
 }
 async function run(action,props={}){
  const a=d.accounts.find(x=>x.actor===selected);if(!a||busy)return;
  busy=true;status.textContent='Working…';el.querySelectorAll('button,input').forEach(x=>x.disabled=true);
  let saved=false;
  try{
   await call('settings',{action,actor:a.actor,address:a.email,revision:action==='save-one'?d.revision:a.revision,...props});saved=true;
   d=await call('settings');render();
   status.textContent=({'save-one':'Saved. Test this mailbox before enabling it.',test:'Incoming login passed. The server accepted the outgoing test email.',delegates:'Department access updated.',enable:'Mailbox enabled.',disable:'Mailbox disabled.'})[action];
  }catch(e){status.textContent=saved?'Saved. Close and reopen to refresh the mailbox status.':e.message;try{d=await call('settings')}catch{}render();}
  finally{busy=false;el.querySelector('[data-close]').disabled=false;el.scrollTop=0;}
 }
 main.oninput=e=>{if(e.target.closest('form'))changed=true};
 main.onsubmit=e=>{e.preventDefault();e.stopPropagation();const f=e.target,data=new FormData(f);
  if(f.hasAttribute('data-one')){const password=data.get('password');f.reset();run('save-one',{password});}
  else if(f.hasAttribute('data-grants')){const a=d.accounts.find(x=>x.actor===selected);if(confirm('Apply the selected read and send permissions for '+a.email+'?'))run('delegates',{delegates:data.getAll('delegate'),version:a.grantVersion});}
 };
 main.onclick=e=>{const b=e.target.closest('button');if(!b||busy||b.type==='submit')return;
 if(!safe())return;
 if(b.dataset.target||b.dataset.do==='back'){selected=b.dataset.target||'';status.textContent='';render();el.scrollTop=0;return}
 if(b.dataset.do==='disable'&&!confirm('Disable this mailbox for its holder and all authorised staff?'))return;
 run(b.dataset.do);
 };
 render();el.showModal();
}

