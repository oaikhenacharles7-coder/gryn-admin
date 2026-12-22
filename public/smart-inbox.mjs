const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=x=>Array.isArray(x)?x:[];
const unread=n=>!n.read&&!n.readAt;
// Legacy broadcasts were stored as message notifications. Do not turn old messages into new mandatory acknowledgements.
const broadcast=n=>n.kind==='broadcast'||n.requiresAck||/^(team|leadership) broadcast$/i.test(String(n.title||'').trim());
const at=x=>Date.parse(x)||Number(x)||0;
export function inboxRows(state,actor,{external=false}={}){
 const notes=list(state.notifications).filter(n=>!n.recipient||n.recipient===actor),staff=list(state.staff),team=list(state.team);
 const rows=[],used=new Set();
 const append=(row,ns=[])=>{const active=ns.filter(unread);for(const n of ns)used.add(n.id);rows.push({...row,count:active.length,required:active.some(n=>n.requiresAck||n.requiresResponse),at:Math.max(at(row.at),...ns.map(n=>at(n.at)),0)});};
 for(const c of list(state.conversations)){
  const m=list(c.messages).at(-1),ns=notes.filter(n=>!broadcast(n)&&!n.followupId&&(n.recordId===c.id||c.queryId&&n.recordId===c.queryId||c.noticeId&&n.recordId===c.noticeId));
  const p=list(c.participants).filter(id=>id!==actor).map(id=>[...staff,...team,...list(state.referrals)].find(x=>x.id===id)?.name).filter(Boolean);
  const l=[...list(state.leads),...list(state.cases)].find(x=>x.id===c.leadId);
  append({id:c.id,kind:external||c.kind==='referral'?'agents':c.noticeId?'broadcast':'staff',title:c.subject||'Conversation',detail:[...p,l?.name].filter(Boolean).join(' · '),preview:m?.body||'No messages yet',at:m?.at,action:'thread'},ns);
 }
 if(!external){
  const groups=new Map();
  for(const m of list(state.quickMessages)){
   if(m.broadcast||m.from!==actor&&m.to!==actor)continue;
   const id=m.from===actor?m.to:m.from;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(m);
  }
  for(const [id,ms] of groups){const latest=ms.slice().sort((a,b)=>at(b.at)-at(a.at))[0],ids=new Set(ms.map(m=>m.id));append({id,kind:'staff',title:staff.find(x=>x.id===id)?.name||'Team chat',detail:'Quick chat',preview:latest.body,at:latest.at,action:'quick'},notes.filter(n=>ids.has(n.recordId)&&!broadcast(n)));}
 }
 for(const n of notes){
  if(used.has(n.id)||!(broadcast(n)||n.requiresResponse||n.followupId||n.kind==='query'||n.kind==='message'||n.kind==='announcement'))continue;
  append({id:n.id,kind:broadcast(n)?'broadcast':n.requiresResponse||n.followupId?'followup':'staff',title:n.title||'Message',detail:broadcast(n)?'Leadership broadcast':n.requiresResponse?'Response required':'Notification',preview:n.body||'',at:n.at,action:n.requiresAck?(unread(n)?'ack':'read'):'notice'},[n]);
 }
 if(!external)for(const d of list(state.drafts))append({id:d.id,kind:'draft',title:d.subject||'Untitled draft',detail:'Unsent message',preview:d.body||'',at:d.updatedAt,action:'draft'});
 return rows.sort((a,b)=>Number(b.required)-Number(a.required)||Number(!!b.count)-Number(!!a.count)||b.at-a.at);
}
export function filterRows(rows,category,query=''){const q=query.trim().toLowerCase();return rows.filter(r=>(category==='all'||category==='unread'&&r.count||category==='action'&&r.required||category===r.kind)&&(!q||[r.title,r.detail,r.preview].join(' ').toLowerCase().includes(q)));}
let filter='all',query='';
const categories=[['all','All'],['unread','Unread'],['action','Needs action'],['staff','Staff'],['agents','Agents / students'],['followup','Follow-ups'],['broadcast','Broadcasts'],['draft','Drafts']];
export function smartInbox(state,actor,external=false){
 const rows=inboxRows(state,actor,{external});
 const role=list(state.staff).find(u=>u.id===actor)?.accessRole;
 function button(r){const id=esc(r.id);if(r.action==='ack')return '<button type="button" data-ack-broadcast="'+id+'">Mark as read</button>';if(r.action==='read')return '<span>Read</span>';if(r.action==='thread')return external?'<button type="button" data-chat-open="'+id+'">Open chat</button>':'<button type="button" data-enhance="thread" data-id="'+id+'">Open chat</button>';if(r.action==='quick')return '<button type="button" data-inbox-quick="'+id+'">Open chat</button>';if(r.action==='draft')return '<button type="button" data-enhance="draft" data-id="'+id+'">Continue</button>';return '<button type="button" '+(external?'data-open-required':'data-open-notification')+'="'+id+'">Open message</button>';}
 return `<section class="panel smart-inbox" data-smart-inbox><style>.smart-inbox .si-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.smart-inbox .si-search{width:min(100%,400px);padding:10px;border:1px solid #a18abf88;border-radius:10px;background:transparent;color:inherit}.smart-inbox .si-filters{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.smart-inbox .si-filters button{background:transparent;color:inherit;border:1px solid #a18abf77;border-radius:20px;padding:6px 11px}.smart-inbox .si-filters button[aria-pressed=true]{background:#69409a;color:white}.smart-inbox .si-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:13px 6px;border-top:1px solid #a18abf55}.smart-inbox .si-row[hidden]{display:none}.smart-inbox .si-row strong,.smart-inbox .si-row p{display:block;overflow-wrap:anywhere;margin:3px 0}.smart-inbox .si-row small{opacity:.8}.smart-inbox .si-count{display:inline-block;background:#69409a;color:white;padding:2px 8px;border-radius:12px}.smart-inbox .si-row button{white-space:nowrap}.smart-inbox .si-row[data-required=true]{border-left:3px solid #b96b1e;padding-left:10px}.smart-inbox .si-row p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.smart-inbox [data-si-status]{font-size:.82rem;opacity:.8}@media(max-width:600px){.smart-inbox .si-row{grid-template-columns:1fr}.smart-inbox .si-row button{width:100%}}</style><div class="panel-head"><div><h2>Unified Smart Inbox</h2><p data-si-status aria-live="polite">Checking live connection…</p></div><div class="si-tools">${external?'':'<button class="primary" data-enhance="compose">Compose</button><button data-inbox-quick="">Quick chat</button>'}${['Owner','Operations'].includes(role)?'<button data-ops="broadcast">Broadcast</button>':''}</div></div><input type="search" class="si-search" aria-label="Search messages" placeholder="Search names, students or messages" value="${esc(query)}"><div class="si-filters">${categories.filter(([k])=>!external||!['staff','draft'].includes(k)).map(([k,label])=>`<button type="button" data-si-filter="${k}" aria-pressed="${filter===k}">${label} <small>${filterRows(rows,k).length}</small></button>`).join('')}</div><p data-si-empty ${filterRows(rows,filter,query).length?'hidden':''}>No messages match this view.</p><div data-si-rows>${rows.map(r=>`<article class="si-row" data-kind="${r.kind}" data-unread="${!!r.count}" data-required="${r.required}" ${filterRows([r],filter,query).length?'':'hidden'}><div><small>${esc(r.detail||categories.find(([k])=>k===r.kind)?.[1])} ${r.at?' · '+esc(new Date(r.at).toLocaleString()):''}</small><strong>${esc(r.title)} ${r.count?`<span class="si-count">${r.count} unread</span>`:''}${r.required?' · Requires action':''}</strong><p>${esc(r.preview)}</p></div>${button(r)}</article>`).join('')}</div></section>`;
}
export function installInbox({openQuick,status=()=>''}={}){
 function apply(root){let shown=0;for(const row of root.querySelectorAll('.si-row')){const matches=filter==='all'||filter==='unread'&&row.dataset.unread==='true'||filter==='action'&&row.dataset.required==='true'||filter===row.dataset.kind;row.hidden=!(matches&&row.querySelector('div').textContent.toLowerCase().includes(query.trim().toLowerCase()));if(!row.hidden)shown++;}root.querySelector('[data-si-empty]').hidden=!!shown;root.querySelectorAll('[data-si-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.siFilter===filter)));}
 document.addEventListener('input',e=>{if(!e.target.matches('.si-search'))return;query=e.target.value;apply(e.target.closest('[data-smart-inbox]'));});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-si-filter],[data-inbox-quick]');if(!b)return;if(b.hasAttribute('data-inbox-quick'))return openQuick?.(b.dataset.inboxQuick||undefined);filter=b.dataset.siFilter;apply(b.closest('[data-smart-inbox]'));});
 const update=()=>document.querySelectorAll('[data-si-status]').forEach(el=>{const value=status();if(el.textContent!==value)el.textContent=value;});
 const observer=new MutationObserver(update);observer.observe(document.body,{childList:true,subtree:true});return ()=>{observer.disconnect();};
}
