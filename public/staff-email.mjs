import {makeMailSimulation} from './mail-simulation.mjs';
import {showMailBody} from './mail-body.mjs';
import {openDocumentSharing} from './document-sharing.mjs';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function call(path,body){
 if(navigator.onLine===false)throw Error('Offline. Keep this tab open and try again when connected.');
 const start=performance.now();
 let ok=false;
 try{
  const r=await fetch('/api/gryn/staff-mail/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{signal:AbortSignal.timeout?.(30000)})});
  let d;try{d=await r.json();}catch{throw Error('Email service could not be reached. Please retry.');}
  if(!r.ok)throw Error(d.error||'Email operation failed.');
  ok=true;return d;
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
${Object.entries(folders).map(([key,name])=>`<button data-folder="${key}">${icon(key)}${name}</button>`).join('')}
<button data-email-page="activity">${icon('activity')}Work activity</button></div>
<div class="gm-paper"><div data-mail-status role="status">Loading mailbox…</div><div data-mail-content></div></div></div>
<div data-dock hidden></div></section>`;
export async function mountEmail(root,fileToProfile){
const $=s=>root.querySelector(s),pane=$('[data-mail-content]'),status=$('[data-mail-status]'),dock=$('[data-dock]'),search=$('[type=search]');
let requestMail=call,isSample=false;
let info,busy=false,draft=null,folder='inbox',query='',history=[],cursor=null,epoch=0;
const layout=()=>root.classList.toggle('compact',root.clientWidth<760);
layout();
const resize=new ResizeObserver(layout);
resize.observe(root);
const removal=new MutationObserver(()=>{if(!root.isConnected){resize.disconnect();removal.disconnect();}});
removal.observe(document.body,{subtree:true,childList:true});
const summaries=new Map();
async function folderPage(options,useRecent){
 const key=options.toString(),saved=summaries.get(key);
 if(useRecent&&saved&&Date.now()-saved.at<30000)return saved.page;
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
 const request=++epoch,options=params();
 if(before)options.set('before',before);
 if(!advance)pane.replaceChildren();
 const result=pending?await pending:await folderPage(options,useRecent).then(data=>({data}),error=>({error}));
 if(request!==epoch||!root.isConnected)return;
 if(result.error){
  if(!advance){const retry=document.createElement('button');retry.type='button';retry.textContent='Retry loading '+folders[folder];retry.onclick=()=>guard(()=>list(before,trail));pane.replaceChildren(retry);}
  throw result.error;
 }
 const data=result.data;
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
 async function change(m,action){summaries.clear();await requestMail('action',{uid:m.uid,uidValidity:m.uidValidity,folder:source(),action});}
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
  const key=message.uid;
  const hit=recent.get(key);
  if(hit&&Date.now()-hit.at<60000)return {...hit.data,starred:message.starred};
  const data=await requestMail('message?folder='+source()+'&uid='+encodeURIComponent(key)+'&uidValidity='+encodeURIComponent(message.uidValidity));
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
    await change(m,action);
    if(actions.includes(action)){if(row.isConnected)row.remove();if(request!==selection)return;await list(cursor,history);return;}
    if(action==='star'||action==='unstar'){
     const active=action==='star';message.starred=active;row.querySelector('[data-mark]').setAttribute('aria-pressed',String(active));button.dataset.action=active?'unstar':'star';button.textContent=active?'Unstar':'Star';button.setAttribute('aria-pressed',String(active));
    }else{
     markSeen(action==='read');
    }
   });
   if(source()==='inbox')reader.querySelector('[data-handled]').onclick=()=>guard(async()=>{
    summaries.clear();await requestMail('handled',{reference:m.uidValidity+':'+m.uid});
    markSeen(true);
    status.textContent='Email marked read and recorded as handled.';
   });
   if(row.dataset.seen!=='true'){
    toggle.disabled=true;
    try{await requestMail('action',{action:'read',uid:m.uid,uidValidity:m.uidValidity,folder:openedFolder});markSeen(true);}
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
 dock.inert=true;try{if(draft.files.length>8||draft.files.reduce((n,file)=>n+file.size,0)>2097152)throw Error('This forward exceeds the CRM attachment limit. Remove individual files or use webmail to forward all of them.');const attachments=await encodeMailFiles(draft.files);summaries.clear();await requestMail('send',{...b,id,attachments,...(reply?{reply:{folder:reply.folder,uid:reply.uid,uidValidity:reply.uidValidity}}:{})});if(draft.forward&&!isSample)logMailWork('Email forwarded',id);draft=null;dock.hidden=true;dock.replaceChildren();status.textContent=isSample?'Test email saved to Sample Sent. No email was sent.':'Email accepted and work recorded.';}finally{dock.inert=false;}});};}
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
 if(b.dataset.emailPage==='setup')return guard(openStaffMailSetup);
 if(b.dataset.emailPage==='compose')return guard(()=>{root.classList.remove('show-folders');compose();});
 if(b.dataset.emailPage==='activity')return guard(()=>{root.classList.remove('show-folders');return activity();});
});
// Both authenticated requests can start together. Show data only after status confirms access.
const initialEpoch=epoch;
const inboxRequest=folderPage(params(),false).then(data=>({data}),error=>({error}));
try{info=await requestMail('status');if(!root.isConnected)return;$('[data-account]').textContent=info.email;highlight();root.querySelector('[data-email-page="setup"]').hidden=!info.canManage;
 if(Array.isArray(info.sampleMessages)){
  isSample=true;
  requestMail=makeMailSimulation(info.sampleMessages);
  root.dataset.mailSimulation='';
  $('[data-account]').textContent='Sample mailbox';
 }else if(info.readOnly)root.dataset.sampleMailbox='';status.textContent=isSample?'Sample mailbox · Actions are simulated':info.readOnly?'Sample mailbox · Read only':info.connected&&info.networkEnabled?'Connected · '+info.email:(info.configured?'Mailbox settings saved · ':'Not connected · ')+info.email+(info.networkEnabled?'':' · Provider connections are disabled in this test environment.');if(epoch!==initialEpoch)return;if(info.connected&&info.networkEnabled)await list(null,[],isSample?null:inboxRequest);else pane.innerHTML='<p>Your existing cPanel mailbox will appear here after Operations saves, tests and enables its connection. CRM sign-in passwords are separate from mailbox passwords.</p>';}catch(e){status.textContent=e.message;}}
export async function openStaffMailSetup(){let d=await call('settings'),busy=false;const el=document.createElement('dialog');el.id='staffMailSetup';el.style.cssText='max-width:min(1000px,95vw);max-height:90vh;overflow:auto';el.innerHTML='<h2>Staff mailbox setup</h2><button type="button" data-close>Close setup</button><main></main><p role="status"></p>';document.body.append(el);const main=el.querySelector('main'),status=el.querySelector('[role="status"]');el.querySelector('[data-close]').onclick=()=>el.close();el.addEventListener('close',()=>el.remove(),{once:true});function render(){main.innerHTML=`<p>Connect existing cPanel accounts. Each mailbox is bound to the matching staff CRM email; staff cannot switch to another person’s inbox.</p><p>Server: ${E(d.host)} · SMTP SSL ${E(d.smtpPort)} · IMAP SSL ${E(d.imapPort)}.</p>${d.networkEnabled?'':'<p class="info">This isolated test site cannot open cPanel mail connections. Save encrypted setup here; testing and activation require the Cloudflare backend.</p>'}<form data-sensitive="true" autocomplete="off"><fieldset><legend>Select staff mailboxes sharing the same existing password</legend><label><input type="checkbox" data-select-all> Select all listed mailboxes</label>${d.accounts.map(a=>`<label><input name="actors" value="${E(a.actor)}" type="checkbox"> ${E(a.name)} · ${E(a.email)}${a.configured?' · Settings saved':''}</label>`).join('')||''}</fieldset><label>Existing shared cPanel mailbox password<input name="password" type="password" autocomplete="new-password" maxlength="1024"></label><p>Leave blank only to retain an existing saved password for the same mailbox. Saving resets connection verification for the selected accounts; it does not change cPanel or CRM passwords.</p><button class="primary" type="submit">Save selected mailbox connections</button></form><h3>Test and enable each mailbox</h3>${d.accounts.map(a=>`<article class="panel"><strong>${E(a.name)}</strong> · ${E(a.email)}<p>${a.enabled?'Enabled':a.configured?'Configured, not enabled':'Not configured'} · Incoming ${a.imapVerified?'tested':'not tested'} · Outgoing ${a.smtpVerified?'tested':'not tested'}</p><button type="button" data-mail-setting="test" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.configured||!d.networkEnabled?'disabled':''}>Test login & send self-test email</button> <button type="button" data-mail-setting="enable" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.imapVerified||!a.smtpVerified||!d.networkEnabled?'disabled':''}>Enable mailbox</button> <button type="button" data-mail-setting="disable" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.enabled?'disabled':''}>Disable CRM mailbox access</button></article>`).join('')}`;main.querySelector('[data-select-all]').onchange=e=>main.querySelectorAll('[name=actors]').forEach(x=>x.checked=e.target.checked);main.querySelector('form').onsubmit=e=>{e.preventDefault();e.stopPropagation();const f=e.currentTarget,fd=new FormData(f),password=fd.get('password');f.querySelector('[name=password]').value='';run({action:'bulk-save',revision:d.revision,actors:fd.getAll('actors'),password},'Mailbox settings saved securely. Test each mailbox before enabling it.');};main.querySelectorAll('[data-mail-setting]').forEach(b=>b.onclick=()=>run({action:b.dataset.mailSetting,actor:b.dataset.id,revision:Number(b.dataset.revision)},b.dataset.mailSetting==='test'?'Incoming login passed and SMTP accepted the self-test email. Confirm receipt, then enable the mailbox.':'Mailbox access updated.'));}
async function run(body,message){if(busy)return;busy=true;main.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Working…';try{await call('settings',body);d=await call('settings');render();status.textContent=message;}catch(e){render();status.textContent=e.message;}finally{busy=false;}}render();el.showModal();}
