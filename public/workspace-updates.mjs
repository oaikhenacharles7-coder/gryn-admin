import {requestJSON} from './network-retry.mjs';
import {notificationAvatar} from './avatars.mjs';
import {submitWorkspaceForm} from './workspace-submit.mjs';
import {unreadChat} from './chat-unread.mjs';
import {initialSeen,nextPopups,popupDuration} from './notification-popup-queue.mjs';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base=['Owner','Operations','Management','Relationship Management','Admission Team','Marketing Team'];
export function installWorkspaceUpdates(ctx){
  let cache=[],seen=initialSeen(ctx.state().notifications||[]);
  const confirmed=new Set(),pending=new Set();
  const isRead=id=>confirmed.has(id)||pending.has(id);
  // A chat read receipt never counts as a reply or a broadcast acknowledgement.
  const readable=n=>!n.requiresAck&&(!n.requiresResponse||n.route==='chat');
  let latest=[];
  async function markRead(ids){
    const wanted=[...new Set(ids)].filter(id=>id&&!isRead(id)&&!latest.some(n=>n.id===id&&!readable(n)));
    if(!wanted.length)return;
    wanted.forEach(id=>pending.add(id));notify(latest);
    try{
      for(let pos=0;pos<wanted.length;pos+=500){
        const batch=wanted.slice(pos,pos+500);
        const result=await requestJSON('/api/gryn/action',{action:'read',ids:batch});
        const saved=result.state?.notifications;
        if(saved?.some(n=>batch.includes(n.id)&&!n.read))throw Error('Read receipt was not saved. Please retry.');
        batch.forEach(id=>confirmed.add(id));
        for(const n of ctx.state().notifications||[])if(confirmed.has(n.id))n.read=true;
      }
    }finally{wanted.forEach(id=>pending.delete(id));notify(latest);}
  }
  const box=document.createElement('section');box.id='notificationDropdown';box.hidden=true;box.setAttribute('aria-label','Notifications');document.body.append(box);
  const sticky=document.createElement('aside');sticky.id='persistentAttention';sticky.setAttribute('aria-label','Messages requiring action');document.body.append(sticky);
 const style=document.createElement('style');style.textContent='#persistentAttention{position:fixed;left:auto!important;inset-inline-start:auto!important;right:16px!important;top:calc(76px + env(safe-area-inset-top));z-index:1150;width:min(360px,calc(100vw - 32px));max-height:44vh;overflow:auto;background:Canvas;color:CanvasText;border:1px solid #a18abf;border-radius:14px;padding:12px;box-shadow:0 8px 24px #0003}#persistentAttention[hidden]{display:none}#notificationPopups{top:auto!important;right:16px!important;bottom:70px!important;max-height:28vh!important}#persistentAttention article{padding:9px;border-top:1px solid #a18abf55}#persistentAttention button{margin:4px 4px 0 0}#persistentAttention p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0} .conversation-popout .enhance-messages,.conversation-popout .quick-history{max-height:45vh;overflow:auto} .conversation-popout textarea{width:100%;box-sizing:border-box} @media(max-width:600px){#notificationPopups{bottom:76px!important;right:8px!important}#persistentAttention{top:120px;max-height:28vh;right:8px!important;width:calc(100vw - 16px)}.conversation-popout .enhance-messages,.conversation-popout .quick-history{max-height:34vh}}';document.head.append(style);
 const popups=document.createElement('div');popups.id='notificationPopups';popups.setAttribute('aria-live','polite');document.body.append(popups);
  const roles=()=>[...base.map(name=>({name,baseRole:name})),...(ctx.state().roleProfiles||[])];
  const items=()=>cache.filter(n=>!n.read).reverse().map(n=>`<article class="notification-item"><div>${notificationAvatar(ctx.state(),n)}<strong>${esc(n.title)}</strong><p>${esc(n.body)}</p><small>${new Date(n.at).toLocaleString()}</small></div><div class="inline-actions">${n.requiresAck?`<button type="button" class="primary" data-ack-broadcast="${esc(n.id)}">Mark as read</button>`:`<button type="button" data-open-notification="${esc(n.id)}">${n.requiresResponse?'Open and respond':'Open'}</button>${!readable(n)?'':`<button type="button" data-mark-notification="${esc(n.id)}">Mark as read</button>`}`}</div></article>`).join('')||'<p>No unread notifications.</p>';
  function notify(list){
    latest=list;for(const n of list)if(n.read)confirmed.add(n.id);
    cache=list.map(n=>isRead(n.id)?{...n,read:true}:n);list=cache;
    const activeIds=new Set(list.map(n=>n.id));
    for(const row of document.querySelectorAll('.notification[data-open-notification]')){
      if(!activeIds.has(row.dataset.openNotification))row.remove();
    }
    const unreadItems=list.filter(n=>!n.read);
    const count=unreadItems.length;const required=unreadItems.filter(n=>n.requiresAck||n.requiresResponse||unreadChat([n]).length);sticky.hidden=!required.length;sticky.innerHTML=required.length?'<strong>Action required · '+required.length+'</strong>'+required.map(n=>'<article><b>'+esc(n.title)+'</b><p>'+esc(n.body)+'</p><button type="button" '+(n.requiresAck?'data-ack-broadcast':'data-open-notification')+'="'+esc(n.id)+'">'+(n.requiresAck?'Mark as read':n.requiresResponse?'Open and respond':'Open chat')+'</button>'+(readable(n)?'<button type="button" data-mark-notification="'+esc(n.id)+'">Mark as read</button>':'')+'</article>').join(''):'';
    ctx.chatAlert?.(list);
    for(const stat of document.querySelectorAll('[data-unread-kind]'))
      stat.textContent=String(unreadItems.filter(n=>n.kind===stat.dataset.unreadKind).length);
    for(const row of document.querySelectorAll('.notification[data-open-notification]')){
      const read=isRead(row.dataset.openNotification);
      row.classList.toggle('read',read);
      for(const b of row.querySelectorAll('[data-mark-notification],[data-ack-broadcast]'))b.hidden=read;
      const status=row.querySelector('[data-read-status]');if(status)status.textContent=read?'Read':'Unread';
    }
    const all=document.querySelector('[data-enhance="readAll"]');
    if(all)all.disabled=!unreadItems.some(readable);
    const unread=unreadChat(list);
    const byThread=new Map();
    for(const n of unread)byThread.set(n.recordId,(byThread.get(n.recordId)||0)+1);
    const badge=document.querySelector('#notificationCount');if(badge)badge.textContent=String(count);
    for(const b of document.querySelectorAll('[data-read-chat]'))b.hidden=b.dataset.readChat.split(',').every(isRead);
    for(const b of document.querySelectorAll('.thread[data-id] .chat-unread-badge')){
      const n=byThread.get(b.closest('.thread').dataset.id)||0;b.textContent=n;b.hidden=!n;
    }
    for(const p of [...popups.children])if(!activeIds.has(p.querySelector('[data-open-notification]')?.dataset.openNotification)||isRead(p.querySelector('[data-open-notification]')?.dataset.openNotification))p.remove();
    box.innerHTML='<div class="panel-head"><h2>Notifications</h2><button type="button" data-read-everything '+ (unreadItems.some(readable)?'':'disabled')+'>Mark all as read</button><button data-dismiss-notifications aria-label="Close notifications">×</button></div>'+items();document.querySelectorAll('[data-route="chat"]').forEach(button=>{let badge=button.querySelector('.chat-unread-badge');if(!badge){badge=document.createElement('span');badge.className='chat-unread-badge';button.append(badge);}badge.textContent=unread.length;badge.hidden=!unread.length;badge.setAttribute('aria-label',unread.length+' unread messages');});pumpPopups();}
  function pumpPopups(){for(const n of nextPopups(cache.filter(n=>!n.requiresAck&&!n.requiresResponse),seen,5-popups.children.length)){seen.add(n.id);const p=document.createElement('article');p.className='notification-popup';p.innerHTML=`<button data-open-notification="${esc(n.id)}">${notificationAvatar(ctx.state(),n)}<strong>${esc(n.title)}</strong><span>${esc(n.body)}</span><small>${n.route==='chat'?'Open chat':n.kind==='overdue'||n.kind==='issue'?'Open issue':'Open record'} →</small></button><button type="button" data-mark-notification="${esc(n.id)}" aria-label="Mark as read">Mark as read</button><button type="button" data-dismiss-popup aria-label="Dismiss notification">×</button>`;popups.append(p);setTimeout(()=>{p.remove();pumpPopups();},popupDuration(n));}}
  async function post(path,body){await ctx.flush();if(ctx.failed())throw Error('Resolve unsaved changes before continuing.');const r=await fetch('/api/gryn/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),data=await r.json();if(!r.ok){const error=Error(data.error);Object.assign(error,{status:r.status,reauthRequired:data.reauthRequired,mfaRequired:data.mfaRequired});throw error;}ctx.apply(data);return data;}
  async function openNotification(id){const n=cache.find(n=>n.id===id)||ctx.state().notifications.find(n=>n.id===id);if(!n)return;box.hidden=true;sticky.style.visibility='';
    document.querySelector('[data-notification-toggle]')?.setAttribute('aria-expanded','false');
    popups.querySelectorAll('.notification-popup').forEach(p=>{if(p.querySelector('[data-open-notification]')?.dataset.openNotification===id)p.remove();});if(n.requiresAck){box.hidden=false;return;} if(readable(n))markRead([id]).catch(err=>ctx.toast('Opened notification, but could not mark it as read: '+err.message));const s=ctx.state();document.querySelector('#dialog').close();
    if(s.issues?.some(i=>i.id===n.recordId&&!i.resolvedAt))return ctx.open('reviewIssue',n.recordId);
    const taskRecord=s.tasks?.find(t=>t.id===n.recordId);if(taskRecord){ctx.go('tasks');return ctx.open('taskFollowup',taskRecord.id);}
    const conversation=s.conversations?.find(c=>c.id===n.recordId||c.queryId===n.recordId||c.noticeId===n.recordId);
    if(conversation){ctx.thread(conversation.id);return;}
    const quick=s.quickMessages?.find(m=>m.id===n.recordId);if(quick){ctx.quickThread?.(quick.from===ctx.actor()?quick.to:quick.from);return;}
    const payment=s.payments.find(p=>p.id===n.recordId);if(payment){ctx.go('payments');return ctx.open('payment',payment.id);}
    const visa=s.visas.find(v=>v.id===n.recordId);if(visa){ctx.go('visa');return ctx.open('visa',visa.id);}
    const lead=s.leads.find(l=>l.id===n.recordId),app=s.applications.find(a=>a.id===n.recordId);
    if(lead){ctx.go('leads');return ctx.openRecord('lead',lead.id);}
    if(app){ctx.go('applications');const result=ctx.openRecord('app',app.id);if(n.followupId){const find=()=>{const f=document.querySelector('[data-followup="'+CSS.escape(n.followupId)+'"]');if(f){f.scrollIntoView({block:'center'});f.querySelector('input')?.focus();return true;}};if(!find()){const observer=new MutationObserver(()=>{if(find())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),10000);}}return result;}
    if(n.route==='chat'){ctx.go('chat');return;}if(n.kind==='profile'){ctx.go('staff');return ctx.open('staffProfile',n.recordId);}
    ctx.go(n.route||'notifications');const task=document.querySelector(`[data-task="${CSS.escape(n.recordId||'')}"]`);task?.scrollIntoView({block:'center'});task?.focus();
  }
  function staffForm(){const role=ctx.state().staff.find(u=>u.id===ctx.actor()).accessRole,choices=roles().filter(r=>role==='Owner'||!['Owner','Operations',...(role==='Management'?['Management']:[])].includes(r.baseRole));ctx.dialog('Create staff account & profile',`<form data-workspace-form="staff" data-sensitive="true" autocomplete="off"><div class="formgrid"><label>Name<input name="name" required maxlength="150"></label><label>Email<input name="email" type="email" required></label><label>Initial password (12+ characters, uppercase, lowercase and number)<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label><label>Role / designation<select name="role" required><option value="">Choose role / designation</option>${choices.map(r=>`<option>${esc(r.name)}</option>`).join('')}</select></label><label>Reports to<select name="managerId"><option value="">No manager</option>${base.map(r=>`<optgroup label="${r}">${ctx.state().staff.filter(u=>u.accessRole===r).map(u=>`<option value="${u.id}">${esc(u.name)} · ${esc(u.role||r)}</option>`).join('')}</optgroup>`).join('')}</select></label><label>Duties<textarea name="duties"></textarea></label></div><p class="hint">The selected role uses its configured permission profile. Leadership and Management sign in through Admin; other profiles through Staff. Existing accounts retain their access settings.</p><div data-staff-reauth></div><p data-workspace-error role="alert"></p><p data-workspace-result role="status"></p><button class="primary" type="submit">Create account</button><button type="button" data-workspace-cancel>Cancel</button></form>`);}
  function roleForm(){const owner=ctx.state().staff.find(u=>u.id===ctx.actor()).accessRole==='Owner';ctx.dialog('Create an extra role',`<form data-workspace-form="role"><label>Role name<input name="name" required maxlength="80"></label><label>Permission profile<select name="baseRole">${base.filter(r=>owner||!['Owner','Operations'].includes(r)).map(r=>`<option>${r}</option>`).join('')}</select></label><button class="primary">Create role</button></form>`);}
  document.addEventListener('click',e=>{const ack=e.target.closest('[data-ack-broadcast]');if(ack){e.stopImmediatePropagation();ack.disabled=true;post('action',{action:'ackBroadcast',id:ack.dataset.ackBroadcast}).then(data=>{const saved=data.state?.notifications?.find(n=>n.id===ack.dataset.ackBroadcast);if(!saved?.read)throw Error('Acknowledgement not confirmed. Please retry.');confirmed.add(saved.id);notify(data.state.notifications||[]);ctx.toast('Marked as read.');}).catch(err=>{ctx.toast(err.message);ack.disabled=false;});return;}const single=e.target.closest('[data-mark-notification]');if(single){e.stopImmediatePropagation();markRead([single.dataset.markNotification]).catch(err=>ctx.toast(err.message));return;}const all=e.target.closest('[data-read-everything],[data-enhance="readAll"]'),thread=e.target.closest('[data-read-chat]');
    if(all||thread){e.stopImmediatePropagation();markRead(all?cache.filter(n=>!n.read).map(n=>n.id):thread.dataset.readChat.split(',')).catch(err=>ctx.toast(err.message));return;}
    const toggle=e.target.closest('[data-notification-toggle]'),open=e.target.closest('[data-open-notification],[data-enhance="notification"]');if(toggle){e.stopImmediatePropagation();box.hidden=!box.hidden;sticky.style.visibility=box.hidden?'':'hidden';toggle.setAttribute('aria-expanded',String(!box.hidden));return;}if(open){e.stopImmediatePropagation();openNotification(open.dataset.openNotification||open.dataset.id).catch(err=>ctx.toast(err.message));return;}if(e.target.closest('[data-dismiss-notifications]')){box.hidden=true;sticky.style.visibility='';}if(e.target.closest('[data-dismiss-popup]')){e.target.closest('.notification-popup').remove();pumpPopups();}if(e.target.closest('[data-workspace="newRole"]'))roleForm();if(e.target.closest('[data-workspace="newStaff"]'))staffForm();if(!box.hidden&&!box.contains(e.target)){box.hidden=true;sticky.style.visibility='';}},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){box.hidden=true;sticky.style.visibility='';}});
  document.addEventListener('submit',async e=>{const f=e.target,kind=f.dataset.workspaceForm;if(!kind)return;e.preventDefault();e.stopPropagation();const error=f.querySelector('[data-workspace-error]');if(error)error.textContent='';await submitWorkspaceForm(f,{submit:data=>post(kind==='staff'?'staff-account':'action',kind==='staff'?data:{...data,action:'createRole'}),saved:form=>document.dispatchEvent(new CustomEvent('gryn:form-saved',{detail:form})),success:()=>{if(kind==='staff'){staffForm();const next=document.querySelector('[data-workspace-form="staff"]');next.querySelector('[data-workspace-result]').textContent='Staff account created. A welcome email is queued with password setup and the correct sign-in link. Enter the next person below.';next.elements.name.focus();}else document.querySelector('#dialog').close();ctx.toast(kind==='staff'?'Staff account created. Ready for the next person.':'Role created.');},failure:err=>{if(kind==='staff'&&err.reauthRequired){const reauth=f.querySelector('[data-staff-reauth]');reauth.replaceChildren();const label=document.createElement('label');label.textContent='Confirm your current CRM password';const input=document.createElement('input');input.type='password';input.name='adminPassword';input.autocomplete='current-password';input.required=true;label.append(input);reauth.append(label);if(err.mfaRequired){const label=document.createElement('label');label.textContent='Authenticator or recovery code';const input=document.createElement('input');input.name='adminOtp';input.autocomplete='one-time-code';input.inputMode='numeric';input.required=true;label.append(input);reauth.append(label);}input.focus();}if(error)error.textContent=err.message;ctx.toast(err.message);}});});
  document.addEventListener('click',e=>{if(!e.target.closest('[data-workspace-cancel]'))return;const f=e.target.closest('form');if(f){f.reset();document.dispatchEvent(new CustomEvent('gryn:form-saved',{detail:f}));}document.querySelector('#dialog').close();});
  document.querySelector('#dialog').addEventListener('close',()=>{const f=document.querySelector('[data-workspace-form="staff"]');if(f){f.reset();document.dispatchEvent(new CustomEvent('gryn:form-saved',{detail:f}));}});
  const visible=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting&&!document.hidden&&!entry.target.closest("dialog:not([open])")&&entry.target.isConnected&&!entry.target.hidden){
      markRead(entry.target.dataset.readChat.split(',')).catch(err=>ctx.toast('Could not mark chat as read: '+err.message));
    }
  });
  const observeChat=()=>{visible.disconnect();for(const b of document.querySelectorAll('#content [data-read-chat],#dialog[open] .conversation-popout [data-read-chat]'))visible.observe(b);};
  new MutationObserver(observeChat).observe(document.querySelector('#content'),{childList:true});
  new MutationObserver(observeChat).observe(document.querySelector('#dialog'),{
    childList:true,subtree:true,attributes:true,attributeFilter:['open','data-read-chat']
  });
  document.addEventListener('visibilitychange',observeChat);
  notify(ctx.state().notifications||[]);return{notify,roles,current:()=>cache};
}


