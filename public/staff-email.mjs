import {showMailBody} from './mail-body.mjs';
import {openDocumentSharing} from './document-sharing.mjs';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function call(path,body){const r=await fetch('/api/gryn/staff-mail/'+path,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});let d;try{d=await r.json();}catch{throw Error('Email service could not be reached. Please retry.');}if(!r.ok)throw Error(d.error||'Email operation failed.');return d;}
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
function showAttachments(container,files,fileToProfile){
 if(!files?.length)return;
 const heading=document.createElement('h4');heading.textContent='Attachments';container.append(heading);
 for(const file of files){
  const group=document.createElement('div');group.className='mail-file';
  const link=document.createElement('a');link.textContent=file.name;group.append(link);
  if(typeof file.data!=='string'){link.textContent+=' · Available in webmail';container.append(group);continue;}
  const share=document.createElement('button');share.type='button';share.textContent='Share in CRM';share.onclick=()=>openDocumentSharing(file);group.append(share);
  link.download=file.name;link.href='data:application/octet-stream;base64,'+file.data;
  if(fileToProfile && /\.(pdf|docx|pptx|txt|jpe?g|png)$/i.test(file.name)){
   const save=document.createElement('button');
   save.type='button';save.textContent='Save to student profile';
   const choose=()=>fileToProfile(file);
   save.onclick=choose;
   link.addEventListener('click',()=>setTimeout(choose,0));
   group.append(save);
  }
  if(['image/jpeg','image/png','image/gif','image/webp'].includes(file.preview)){
   const image=document.createElement('img');image.alt=file.name;image.loading='lazy';
   image.src='data:'+file.preview+';base64,'+file.data;group.append(image);
  }else if(['application/pdf','text/plain'].includes(file.preview)){
   const details=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent='Preview '+file.name;details.append(summary);
   details.ontoggle=()=>{
    if(!details.open||details.children.length>1)return;
    if(file.preview==='text/plain'){
     const pre=document.createElement('pre');
     pre.textContent=new TextDecoder().decode(Uint8Array.from(atob(file.data),c=>c.charCodeAt(0)));
     details.append(pre);
    }else{
     previewPDF(details,file);
    }
   };group.append(details);
  }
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
export const emailPage=()=>`<section id="staffEmailWorkspace" class="panel"><div class="panel-head"><div><span class="eyebrow">OFFICIAL COMMUNICATIONS</span><h2>📧 Email</h2></div><button type="button" data-email-page="setup" hidden>Manage staff mailboxes</button></div><p data-mail-status role="status">Loading your mailbox…</p><div class="inline-actions"><button type="button" data-email-page="inbox">Inbox</button><button type="button" data-email-page="compose">Compose email</button><button type="button" data-email-page="activity">Email work activity</button></div><div data-mail-content></div></section>`;
export async function mountEmail(root,fileToProfile){const pane=root.querySelector('[data-mail-content]'),status=root.querySelector('[data-mail-status]');let info,busy=false,pageBefore=null,draft=null;
async function guard(fn){if(busy)return;busy=true;try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;}}
function ready(){if(!info?.connected||!info.networkEnabled)throw Error(!info?.networkEnabled?'This test site does not send or read cPanel email. Operations can save secure setup here; connection testing happens on the enabled Cloudflare backend.':'Your mailbox is not connected. Ask Operations to configure and test it.');}
const mailDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Lagos'});
function dateLabel(value){
 const timestamp=Date.parse(value);
 return Number.isFinite(timestamp)?mailDate.format(timestamp):'';
}
function headerRows(fields){return fields.filter(([,v])=>v).map(([k,v])=>`<dt>${E(k)}</dt><dd>${E(v)}</dd>`).join('');}
function messageRow(m){
 return `<button type="button" class="mail-row" data-mail-open="${E(m.uid)}" data-seen="${m.seen?'true':'false'}" aria-pressed="false">
 <span class="mail-sender">${E(m.name||m.from)}</span><span class="mail-flag">${m.seen?'Read':'Unread'}</span>
 <span class="mail-subject">${E(m.subject||'(No subject)')}</span><small>${E(dateLabel(m.date))}</small></button>`;
}
async function list(before){
 ready();status.textContent='Loading inbox…';
 const data=await call('inbox'+(before?'?before='+encodeURIComponent(before):''));
 if(!root.isConnected)return;
 pageBefore=data.before;
 pane.innerHTML=`<h3>Inbox · ${E(info.email)}</h3><div class="mail-split"><div class="mail-index"><div class="mail-list">${data.messages.sort((a,b)=>Number(!!a.seen)-Number(!!b.seen)).map(messageRow).join('')||'<p>Your inbox is empty.</p>'}</div>${pageBefore?'<button type="button" data-older>Older emails</button>':''}</div><article data-email-reader tabindex="-1" aria-label="Reading pane"><p>Select an email to read it.</p></article></div>`;
 status.textContent='';
 const split=pane.querySelector('.mail-split'),reader=pane.querySelector('[data-email-reader]');
 let selection=0;
 function back(row){
  selection++;
  split.classList.remove('mail-reading');
  row.focus();
 }
 async function open(row,message){
  const request=++selection;
  for(const button of split.querySelectorAll('[data-mail-open]'))button.setAttribute('aria-pressed',String(button===row));
  split.classList.add('mail-reading');
  reader.innerHTML='<button type="button" data-back>← Message list</button><p role="status">Opening email…</p>';
  reader.querySelector('[data-back]').onclick=()=>back(row);
  reader.focus();
  try{
   const m=await call('message?uid='+encodeURIComponent(message.uid)+'&uidValidity='+encodeURIComponent(message.uidValidity));
   if(request!==selection||!reader.isConnected)return;
   reader.innerHTML=`<button type="button" data-back>← Message list</button><h3>${E(m.subject||'(No subject)')}</h3>
   <dl class="mail-headers">${headerRows([['From',[m.name,m.from].filter(Boolean).join(' · ')],['To',m.to||'Undisclosed'],['Cc',m.cc],['Date',m.originalDate||m.date]])}</dl>
   <div class="inline-actions" aria-label="Message actions"><button type="button" class="primary" data-reply>Reply</button><button type="button" data-forward>Forward</button><button type="button" data-action="archive">Archive</button><button type="button" data-action="spam">Spam</button><button type="button" data-action="trash">Delete</button><button type="button" data-star aria-pressed="${Boolean(m.starred)}">${m.starred?'Unstar':'Star'}</button></div>
   <details class="mail-more"><summary>More</summary><dl class="mail-headers">${headerRows([['Subject',m.subject],['Message ID',m.messageId||'Unavailable'],['X-Mozilla-Status',m.mozillaStatus||'Header absent']])}</dl>
   <button type="button" data-action="${row.dataset.seen==='true'?'unread':'read'}">${row.dataset.seen==='true'?'Mark unread':'Mark read'}</button>
   <button type="button" data-handled>Mark read &amp; record as handled</button>
   <button type="button" data-contrast aria-pressed="false">High contrast</button></details>
   ${m.scanReport?'<details><summary>Mail server screening report</summary><pre style="white-space:pre-wrap">'+E(m.scanReport)+'</pre></details>':''}<div class="mail-body">${E(m.text)}</div><section data-mail-files></section>`;
   showMailBody(reader.querySelector('.mail-body'),m);
   showAttachments(reader.querySelector('[data-mail-files]'),m.attachments,fileToProfile);
   reader.querySelector('[data-back]').onclick=()=>back(row);
   reader.querySelector('[data-reply]').onclick=()=>compose(m);
   reader.querySelector('[data-forward]').onclick=()=>compose(m,true);
   const toggle=reader.querySelector('[data-action="read"],[data-action="unread"]');
   function markSeen(seen){
    row.dataset.seen=String(seen);row.querySelector('.mail-flag').textContent=seen?'Read':'Unread';
    toggle.dataset.action=seen?'unread':'read';toggle.textContent=seen?'Mark unread':'Mark read';
    const list=row.parentElement;if(list)for(const el of [...list.children].sort((a,b)=>Number(a.dataset.seen==='true')-Number(b.dataset.seen==='true')||Number(b.dataset.mailOpen)-Number(a.dataset.mailOpen)))list.append(el);
   }
   const contrast=reader.querySelector('[data-contrast]');
   contrast.onclick=()=>contrast.setAttribute('aria-pressed',String(reader.querySelector('.mail-body').classList.toggle('mail-contrast')));
   const star=reader.querySelector('[data-star]');
   star.dataset.action=m.starred?'unstar':'star';
   for(const button of reader.querySelectorAll('[data-action]'))button.onclick=()=>guard(async()=>{
    const action=button.dataset.action;
    if(action==='trash'&&!confirm('Move this message to Trash?'))return;
    await call('action',{action,uid:m.uid,uidValidity:m.uidValidity});
    if(['archive','spam','trash'].includes(action)){if(row.isConnected)row.remove();if(request!==selection)return;await list();return;}
    if(action==='star'||action==='unstar'){
     const active=action==='star';button.dataset.action=active?'unstar':'star';button.textContent=active?'Unstar':'Star';button.setAttribute('aria-pressed',String(active));
    }else{
     markSeen(action==='read');
    }
   });
   reader.querySelector('[data-handled]').onclick=()=>guard(async()=>{
    await call('handled',{reference:m.uidValidity+':'+m.uid});
    markSeen(true);
    status.textContent='Email marked read and recorded as handled.';
   });
   if(row.dataset.seen!=='true'){
    toggle.disabled=true;
    try{await call('action',{action:'read',uid:m.uid,uidValidity:m.uidValidity});markSeen(true);}
    catch{if(request===selection)status.textContent='Message opened. Read status could not be saved. Use Mark read to retry.';}
    finally{toggle.disabled=false;}
   }
  }catch(error){
   if(request!==selection||!reader.isConnected)return;
   status.textContent=error.message;
  }
 }
 pane.querySelector('[data-older]')?.addEventListener('click',()=>guard(()=>list(pageBefore)));
 const byId=new Map(data.messages.map(m=>[String(m.uid),m]));
 for(const row of split.querySelectorAll('[data-mail-open]'))row.onclick=()=>open(row,byId.get(row.dataset.mailOpen));
}
function compose(reply,forward=false){
 try{ready();}catch(e){status.textContent=e.message;return;}
 if(reply&&draft&&!confirm('Replace your current email draft?'))return;
 if(reply||!draft){
  const files=[];
  if(forward){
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
  draft={id:crypto.randomUUID(),from:info.email,cc:'',bcc:'',files,forward,to:forward?'':reply?.replyTo||'',
   subject:forward?(/^Fwd:/i.test(subject)?subject:'Fwd: '+subject):reply?(/^Re:/i.test(subject)?subject:'Re: '+subject):'',
   text:forward?['','Forwarded message','From: '+reply.from,'Date: '+(reply.originalDate||reply.date),'Subject: '+subject,'',reply.text].join('\n'):'',
   reply:reply&&!forward?{uid:reply.uid,uidValidity:reply.uidValidity}:null};
 }
 reply=draft.reply;const id=draft.id;pane.innerHTML=`<h3>${reply?'Reply to email':draft.forward?'Forward email':'Compose email'}</h3><form data-sensitive="true" autocomplete="off"><label>From · verified mailbox<input readonly name="from" type="email" required value="${E(draft.from)}"></label><small id="recipient-help">Enter up to 40 recipients across To, Cc and Bcc. Separate addresses with commas or semicolons.</small><label>To<input name="to" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" required value="${E(draft.to)}" ${reply?'readonly':''}></label><label>Cc<input name="cc" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" value="${E(draft.cc)}"></label><label>Bcc<input name="bcc" type="text" inputmode="email" spellcheck="false" aria-describedby="recipient-help" value="${E(draft.bcc)}"></label><label>Subject<input name="subject" required maxlength="250" value="${E(draft.subject)}"></label><details class="mail-more"><summary>Message details</summary><dl class="mail-headers">${headerRows([['Date','Set when sent'],['Message ID','<'+id+'@grynindexedu.com>'],['X-Mozilla-Status','Incoming header only']])}</dl></details><label>Message<textarea name="text" required maxlength="50000" rows="12">${E(draft.text)}</textarea></label>${info.attachmentsEnabled?'<label>Attach files<input type="file" multiple data-mail-upload></label><small>Up to 8 files, 2 MiB total.</small><div data-selected-files></div>':''}<button type="submit" class="primary">${reply?'Send reply':'Send email'}</button></form>`;status.textContent='Draft stays in this tab. Your cPanel password is never shown.';const composeForm=pane.querySelector('form');for(const name of ['to','cc','bcc']){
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
   if(files.length>8||files.reduce((n,f)=>n+f.size,0)>2*1024*1024){status.textContent='Choose up to 8 files totalling 2 MiB or less.';return;}
   draft.files=files;drawFiles();status.textContent='';
  };drawFiles();
 }
 composeForm.oninput=()=>Object.assign(draft,Object.fromEntries(new FormData(composeForm)));composeForm.onsubmit=e=>{e.preventDefault();e.stopPropagation();const f=e.currentTarget;if(!f.reportValidity())return;guard(async()=>{const b=Object.fromEntries(new FormData(f));const unique=new Set();
 for(const name of ['to','cc','bcc']){
  const input=f.elements[name],addresses=String(b[name]).split(/[;,]/).map(v=>v.trim()).filter(Boolean);
  const invalid=addresses.find(v=>v.length>254||!/^([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+)@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v));
  if(invalid||name==='to'&&!addresses.length){
   input.setCustomValidity(invalid?'Check this email address: '+invalid:'Enter at least one To address.');
   input.reportValidity();return;
  }
  b[name]=addresses.filter(v=>{const key=v.toLowerCase();if(unique.has(key))return false;unique.add(key);return true;}).join(', ');
 }
 if(unique.size>40){status.textContent='Choose up to 40 recipients across To, Cc and Bcc.';return;}
 f.querySelector('button[type=submit]').disabled=true;try{if(draft.files.length>8||draft.files.reduce((n,file)=>n+file.size,0)>2097152)throw Error('This forward exceeds the CRM attachment limit. Remove individual files or use webmail to forward all of them.');const attachments=await encodeMailFiles(draft.files);await call('send',{...b,id,attachments,...(reply?{reply:{uid:reply.uid,uidValidity:reply.uidValidity}}:{})});draft=null;pane.innerHTML='<h3>Mail server accepted your email</h3><p>Your email activity was recorded. Acceptance does not guarantee delivery to the recipient’s inbox.</p>';status.textContent='Email accepted and work recorded.';}finally{if(f.isConnected)f.querySelector('button[type=submit]').disabled=false;}});};}
async function activity(){const d=await call('activity');pane.innerHTML=`<h3>Email work activity</h3><h4>Accessible team summary · last ${E(d.periodDays)} days</h4><div class="tablewrap"><table><thead><tr><th>Staff</th><th>Activity</th><th>Count</th></tr></thead><tbody>${(d.summary||[]).map(x=>`<tr><td>${E(x.name)}</td><td>${E(x.kind)}</td><td>${E(x.count)}</td></tr>`).join('')||'<tr><td colspan="3">No email work recorded.</td></tr>'}</tbody></table></div><h4>Your recent activity</h4>${d.activity.map(x=>`<p><strong>${E(x.kind)}</strong> · ${E(new Date(x.at).toLocaleString())}</p>`).join('')||'<p>No email work recorded yet.</p>'}`;status.textContent='Email activity loaded.';}
root.addEventListener('click',e=>{const b=e.target.closest('[data-email-page]');if(!b)return;guard(async()=>{if(b.dataset.emailPage==='setup')return openStaffMailSetup();if(b.dataset.emailPage==='compose')return compose();if(b.dataset.emailPage==='activity')return activity();return list();});});
try{info=await call('status');if(!root.isConnected)return;root.querySelector('[data-email-page="setup"]').hidden=!info.canManage;status.textContent=info.connected&&info.networkEnabled?'Connected · '+info.email:(info.configured?'Mailbox settings saved · ':'Not connected · ')+info.email+(info.networkEnabled?'':' · Provider connections are disabled in this test environment.');if(info.connected&&info.networkEnabled)await list();else pane.innerHTML='<p>Your existing cPanel mailbox will appear here after Operations saves, tests and enables its connection. CRM sign-in passwords are separate from mailbox passwords.</p>';}catch(e){status.textContent=e.message;}}
export async function openStaffMailSetup(){let d=await call('settings'),busy=false;const el=document.createElement('dialog');el.id='staffMailSetup';el.style.cssText='max-width:min(1000px,95vw);max-height:90vh;overflow:auto';el.innerHTML='<h2>Staff mailbox setup</h2><button type="button" data-close>Close setup</button><main></main><p role="status"></p>';document.body.append(el);const main=el.querySelector('main'),status=el.querySelector('[role="status"]');el.querySelector('[data-close]').onclick=()=>el.close();el.addEventListener('close',()=>el.remove(),{once:true});function render(){main.innerHTML=`<p>Connect existing cPanel accounts. Each mailbox is bound to the matching staff CRM email; staff cannot switch to another person’s inbox.</p><p>Server: ${E(d.host)} · SMTP SSL ${E(d.smtpPort)} · IMAP SSL ${E(d.imapPort)}.</p>${d.networkEnabled?'':'<p class="info">This isolated test site cannot open cPanel mail connections. Save encrypted setup here; testing and activation require the Cloudflare backend.</p>'}<form data-sensitive="true" autocomplete="off"><fieldset><legend>Select staff mailboxes sharing the same existing password</legend><label><input type="checkbox" data-select-all> Select all listed mailboxes</label>${d.accounts.map(a=>`<label><input name="actors" value="${E(a.actor)}" type="checkbox"> ${E(a.name)} · ${E(a.email)}${a.configured?' · Settings saved':''}</label>`).join('')||''}</fieldset><label>Existing shared cPanel mailbox password<input name="password" type="password" autocomplete="new-password" maxlength="1024"></label><p>Leave blank only to retain an existing saved password for the same mailbox. Saving resets connection verification for the selected accounts; it does not change cPanel or CRM passwords.</p><button class="primary" type="submit">Save selected mailbox connections</button></form><h3>Test and enable each mailbox</h3>${d.accounts.map(a=>`<article class="panel"><strong>${E(a.name)}</strong> · ${E(a.email)}<p>${a.enabled?'Enabled':a.configured?'Configured, not enabled':'Not configured'} · Incoming ${a.imapVerified?'tested':'not tested'} · Outgoing ${a.smtpVerified?'tested':'not tested'}</p><button type="button" data-mail-setting="test" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.configured||!d.networkEnabled?'disabled':''}>Test login & send self-test email</button> <button type="button" data-mail-setting="enable" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.imapVerified||!a.smtpVerified||!d.networkEnabled?'disabled':''}>Enable mailbox</button> <button type="button" data-mail-setting="disable" data-id="${E(a.actor)}" data-revision="${a.revision}" ${!a.enabled?'disabled':''}>Disable CRM mailbox access</button></article>`).join('')}`;main.querySelector('[data-select-all]').onchange=e=>main.querySelectorAll('[name=actors]').forEach(x=>x.checked=e.target.checked);main.querySelector('form').onsubmit=e=>{e.preventDefault();e.stopPropagation();const f=e.currentTarget,fd=new FormData(f),password=fd.get('password');f.querySelector('[name=password]').value='';run({action:'bulk-save',revision:d.revision,actors:fd.getAll('actors'),password},'Mailbox settings saved securely. Test each mailbox before enabling it.');};main.querySelectorAll('[data-mail-setting]').forEach(b=>b.onclick=()=>run({action:b.dataset.mailSetting,actor:b.dataset.id,revision:Number(b.dataset.revision)},b.dataset.mailSetting==='test'?'Incoming login passed and SMTP accepted the self-test email. Confirm receipt, then enable the mailbox.':'Mailbox access updated.'));}
async function run(body,message){if(busy)return;busy=true;main.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='Working…';try{await call('settings',body);d=await call('settings');render();status.textContent=message;}catch(e){render();status.textContent=e.message;}finally{busy=false;}}render();el.showModal();}
