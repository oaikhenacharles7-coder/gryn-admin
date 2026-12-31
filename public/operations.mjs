import {teamWorkflow,canAssignAdmissions,admissionOfficer} from './workflow-policy.mjs';
import {lowData} from './sync-view.mjs';
import {presenceLabel,presenceDetails,staffSummary,downloadStaffReport,connectedStatus,linkedMonitorLeads} from './staff-monitor.mjs';
import {lagosDay,periodRange,workTotal,duration} from './time-summary.mjs';
import {avatar} from './avatars.mjs';
import {workflowActive,isMarketing} from './workflow-policy.mjs';
import {renderChatBody} from './chat-expressions.mjs';
import {unreadChat} from './chat-unread.mjs';


const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(label,action,id='')=>`<button type="button" class="secondary smallbtn" data-ops="${action}" data-id="${esc(id)}">${label}</button>`;
const field=(label,name,value='',type='text')=>`<label class="enhance-field">${label}<input name="${name}" type="${type}" value="${esc(value)}"></label>`;
const area=(label,name,value='')=>`<label class="enhance-field">${label}<textarea name="${name}" maxlength="12000">${esc(value)}</textarea></label>`;
export function createOperations(ctx){let recipient='',destination='UK',staffFilter='',newsCache={},newsPending=new Set(),importText='';const state=ctx.state,actor=ctx.actor,me=()=>state().staff.find(x=>x.id===actor()),admin=()=>['Owner','Operations'].includes(me()?.accessRole),name=id=>state().staff.find(x=>x.id===id)?.name||'Team member';
setInterval(()=>{if(document.hidden||navigator.onLine===false||lowData())return;const select=document.querySelector('#newsDestination');if(!select)return;const options=[...select.options].map(o=>o.value);destination=options[(options.indexOf(destination)+1)%options.length];select.value=destination;update();},60000);
async function post(path,body){await ctx.flush();if(ctx.failed())throw Error('Resolve unsaved changes first.');const r=await fetch('/api/gryn/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error);if(d.state)ctx.apply(d);return d;}
const action=b=>post('action',b);
function countryField(value=''){const countries=[...new Set((state().schools||[]).flatMap(x=>[...(x.countries||[]),x.country,...(x.sources||[]).map(y=>y.countryAsListed)]).filter(Boolean))].sort();return `<label class="field">Destination<input name="country" list="directory-countries" value="${esc(value||'')}"><datalist id="directory-countries">${countries.map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist></label>`;}
document.addEventListener('change',e=>{if(e.target.name!=='school')return;const f=e.target.closest('form'),school=state().schools?.find(x=>x.name===e.target.value),countries=[...new Set([...(school?.countries||[]),school?.country,...(school?.sources||[]).map(x=>x.countryAsListed)].filter(Boolean))];if(f?.querySelector('#directory-countries')&&countries.length)f.querySelector('#directory-countries').innerHTML=countries.map(x=>`<option value="${esc(x)}"></option>`).join('');if(f?.elements.country&&countries.length===1){f.elements.country.value=countries[0];f.elements.country.dispatchEvent(new Event('input',{bubbles:true}));}});
function schoolField(value=''){const names=[...new Set([...(state().schools||[]).map(x=>x.name),...state().leads.map(x=>x.school).filter(Boolean)])].sort();return `<label class="field">University / school<input name="school" list="school-directory" value="${esc(value)}" maxlength="250" autocomplete="off"><datalist id="school-directory">${names.map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist><small>${state().schools?.length?'Search partner-school names from your uploaded workbook. Names and campus variants follow the source.':'Suggestions use existing cases. Upload the school list under Settings to complete the directory.'}</small></label>`;}
function intakeFields(x={}){const y=new Date().getFullYear(),old=Number(x.intakeYear)<y&&x.intakeYear;const intakes=['January','May','September'];if(x.historical&&x.intake&&!intakes.includes(x.intake))intakes.push(x.intake);return `<label class="field">Intake<select name="intake" required><option value="">Choose intake</option>${intakes.map(v=>`<option ${v===x.intake?'selected':''}>${esc(v)}</option>`).join('')}</select></label><label class="field">Intake year<input name="intakeYear" type="number" step="1" min="${old?Number(x.intakeYear):y}" max="9999" value="${esc(x.intakeYear||y)}" list="intake-years" required><datalist id="intake-years">${Array.from({length:20},(_,i)=>`<option value="${y+i}"></option>`).join('')}</datalist>${old?'<small>Historical year retained. Any change must be current year or later.</small>':''}</label>`;}
function monitoringAvatar(u){const photo=state().profiles?.find(p=>p.actor===u.id)?.photo;return `<span class="avatar-circle monitoring-avatar">${esc(u.name.split(' ').map(x=>x[0]).slice(0,2).join(''))}${photo&&['image/jpeg','image/png'].includes(photo.type)?`<img class="monitoring-photo" src="/api/gryn/files/${encodeURIComponent(photo.id)}" alt="${esc(u.name)} profile picture">`:''}</span>`;}
document.addEventListener('error',e=>{if(e.target?.matches?.('img.monitoring-photo'))e.target.hidden=true;},true);
const gxStyle=document.createElement('style');gxStyle.textContent=".gx{--ink:#251d35;--muted:#685e77;--paper:#fff;--line:#e7e1ed;--accent:#672469;--soft:#f6f2f9;color:var(--ink);container-type:inline-size;font:14px/1.45 Inter,system-ui,sans-serif;min-width:0}\n.gx.gxDetail{container-type:normal;width:min(720px,calc(100vw - 64px));max-width:100%;overflow-wrap:anywhere}.gx *{box-sizing:border-box}.gx .gxBar,.gx .gxRow,.gx .gxActions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.gx .gxBar{justify-content:space-between}.gx .gxRow{flex-wrap:nowrap;min-width:0}.gx .gxPanel,.gx .gxCard,.gx .gxBoard{background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:0 4px 14px #29113e05;margin-bottom:14px}\n.gx h2,.gx h3,.gx p{margin:0;color:var(--ink);line-height:1.35}.gx h2{font-size:20px}.gx h3{font-size:15px}.gx small,.gx .gxSub{font:500 12px/1.4 Inter,system-ui;color:var(--muted);letter-spacing:0;text-transform:none}.gx .gxSub{margin:6px 0 14px}.gx .gxKicker{font-size:10px;font-weight:750;letter-spacing:1.4px;color:var(--muted);text-transform:uppercase;margin:14px 0 6px}\n.gx button,.gx select,.gx input,.gx textarea{margin:0;min-width:0;max-width:100%;width:auto;min-height:37px;border-radius:10px;border:1px solid var(--line);padding:8px 11px;background:var(--paper);color:var(--ink);font:600 12px/1.35 Inter,system-ui;letter-spacing:normal;box-shadow:none;text-transform:none;white-space:normal}\n.gx button{cursor:pointer}.gx button:hover,.gx button[aria-pressed=true],.gx button.gxMain{color:white;background:#612165;border-color:#612165}.gx button:disabled{opacity:.55;cursor:default}.gx button.gxDanger{color:#b12a45;background:#fff1f4;border-color:#ffdce6}.gx button:focus-visible{outline:3px solid #c373b9;outline-offset:2px}.gx .gxActions>*{flex:1 1 auto}.gx .gxActions{margin-top:12px}.gx .gxBoard{background:linear-gradient(125deg,#271635,#542556);color:white}.gx .gxBoard h2,.gx .gxBoard small{color:white}.gx .gxCounts{display:grid;grid-template-columns:repeat(auto-fit,minmax(89px,1fr));gap:6px;margin-top:14px}.gx .gxCounts button{background:#ffffff0d;border:1px solid #ffffff22;text-align:left;color:#f6eefd;font-weight:500}.gx .gxCounts button[aria-pressed=true],.gx .gxCounts button:hover{background:white;color:#421549}.gx .gxCounts strong{display:block;font-size:23px;font-weight:700}\n.gx .gxGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:16px}.gx .gxCard{margin:0;display:flex;flex-direction:column;padding:16px;min-width:0}.gx .gxName{flex:1;text-align:left;padding:0;background:none!important;border:0;color:var(--ink)!important;overflow-wrap:anywhere;font-size:15px}.gx .gxName small{display:block;margin-top:3px}.gx .gxName:hover{text-decoration:underline}.gx .avatar-circle{display:grid;place-items:center;position:relative;overflow:hidden;width:41px;height:41px;flex:0 0 41px;border-radius:50%;background:var(--soft);color:var(--accent)}.gx .avatar-circle img{position:absolute;inset:0;object-fit:cover;width:100%;height:100%}\n.gx .gxPill{display:inline-flex;align-items:center;font-size:11px;font-weight:700;border-radius:18px;padding:4px 9px;background:var(--soft);color:var(--muted)}.gx [data-gx-status=Active]{background:#dcf8ed;color:#106347}.gx [data-gx-status=Online]{background:#e6efff;color:#274b90}.gx [data-gx-status=Idle],.gx [data-gx-status=Away],.gx [data-gx-status=Reconnecting]{background:#fff1cd;color:#83540a}.gx .gxBad,.gx [data-gx-status=Suspended],.gx [data-gx-status=Frozen]{color:#b22249;background:#ffedf2;border-radius:8px}\n.gx .gxMetric{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;text-align:center}.gx .gxMetric>div{padding:6px 0;min-width:0}.gx .gxMetric b{display:block;font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}.gx .gxMetric small{font-size:11px}.gx .gxTimes{margin-top:auto;grid-template-columns:1.3fr 1fr 1fr;background:var(--soft);padding:6px;border-radius:12px}.gx .gxTimes b{font-size:14px}.gx .gxCard .gxActions{border-top:1px solid var(--line);padding-top:12px}.gx details>summary{cursor:pointer;color:var(--accent);font-weight:650}.gx .gxLine{display:flex;gap:12px;justify-content:space-between;align-items:center;padding:11px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.gx .gxLine>*{min-width:0}.gx .gxLine small{display:block}.gx .gxScroll{overflow:auto}.gx table{width:100%;white-space:nowrap}.gx th,.gx td{background:var(--paper);color:var(--ink);font-size:12px;text-align:left;padding:10px}.gx label{display:grid;gap:6px;margin:12px 0;color:var(--ink)}.gx .gxFilters{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.gx .gxFilters>*{flex:1 1 128px;min-width:0}.gx .gxMenus{display:grid;grid-template-columns:1fr 1fr;gap:9px}.gx .gxMenus button{min-height:46px}.gx .gxActions button{padding:8px}.gx .gxCard small{overflow-wrap:anywhere}.gx [data-gx-title]{font-weight:700}\n@container(max-width:1040px){.gx .gxGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}@container(max-width:685px){.gx .gxGrid{grid-template-columns:1fr}.gx .gxCounts{grid-template-columns:repeat(3,1fr)}.gx .gxCard,.gx .gxPanel{padding:13px}.gx button{min-height:42px}}@container(max-width:300px){.gx .gxMetric:not(.gxTimes){grid-template-columns:repeat(2,1fr)}.gx .gxTimes b{font-size:12px}.gx .gxMenus{grid-template-columns:1fr}}\n[data-theme=dark] .gx,.dark .gx,[data-theme=night] .gx,body.night .gx{--paper:#241c33;--ink:#faf6ff;--muted:#c7bed7;--line:#463855;--soft:#39294a;--accent:#edb8f5}";if(!document.getElementById('grynMonitorStyles')){gxStyle.id='grynMonitorStyles';document.head.append(gxStyle)}
let monitorPeriod='day',monitorDate='',gxMode='Cards',gxStatus='',gxTeam='',gxDevice='',gxCountry='',gxFind='',gxAlert='',gxShowArchive=false;
const gxBtn=(title,op,id='',css='',extra='')=>`<button type="button" class="${css}" data-gx="${op}" data-id="${esc(id)}" ${extra}>${esc(title)}</button>`;
const gxPick=(title,key,values,value)=>`<select data-gx-filter="${key}" aria-label="${title}"><option value="">${title}</option>${[...new Set(values.filter(Boolean))].sort().map(x=>`<option ${x===value?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('')}</select>`;
const gxDate=t=>t&&Number.isFinite(new Date(t).getTime())?new Date(t).toLocaleString('en-GB',{timeZone:'Africa/Lagos',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' WAT':'No timestamp';
const gxStatusOf=(s,u)=>({remove:'Removed',archive:'Archived',suspend:'Suspended'}[u.monitorAccess?.kind]||(u.frozen?'Frozen':presenceLabel(s,u.id)));
const gxPill=x=>`<span class="gxPill" data-gx-status="${esc(x)}">${esc(connectedStatus(x)&&x!=='Online'?'Online · '+x:x)}</span>`;
const gxLine=(label,detail='',action='')=>`<div class="gxLine"><div>${esc(label)}<small>${esc(detail)}</small></div>${action}</div>`;
const gxGrid=(items,css='')=>`<div class="gxMetric ${css}">${items.map(([k,v,attr='',bad=false])=>`<div class="${bad?'gxBad':''}"><b ${attr}>${esc(v??'—')}</b><small>${esc(k)}</small></div>`).join('')}</div>`;
function gxWork(s,id){
 const tasks=s.tasks.filter(x=>x.staffId===id&&!x.done);
 const leads=s.leads.filter(l=>[l.staffId,l.relationshipId,l.admissionId].includes(id)&&!l.historical&&!l.archivedAt&&!['Rejected','Cancelled','Enrolled'].includes(l.status));
 const issues=(s.issues||[]).filter(x=>x.staffId===id&&!x.resolvedAt);
 const visas=(s.visas||[]).filter(v=>v.assigneeId===id&&!v.historical&&!v.archivedAt&&!['Rejected','Cancelled','Enrolled','Visa granted','Visa refused'].includes(v.status));
 return {tasks,issues,leads,visas,count:tasks.length+leads.length+issues.length+visas.length};
}
function gxRows(s){
 const date=monitorDate||lagosDay();
 const snapshot=s.workReport?.key===monitorPeriod+date;
 return s.staff.filter(u=>gxShowArchive===['archive','remove'].includes(u.monitorAccess?.kind)).map(u=>{
 const p=s.presence?.[u.id]||{},work=gxWork(s,u.id),status=gxStatusOf(s,u),connection=presenceDetails(s,u.id),profile=s.profiles?.find(x=>x.actor===u.id);
 const country=u.officeCountry||u.country||profile?.country||'Unspecified';
 const device=p.device||'Unknown';
 const overdue=work.tasks.filter(t=>t.day<lagosDay());
 const ready=s.applications.filter(a=>!a.historical&&ctx.readyCase?.(a)&&work.leads.some(l=>l.id===a.leadId&&(l.admissionId||l.staffId)===u.id));
 const unseen=work.leads.filter(l=>!l.attendedAt&&l.staffId===u.id);
 return {u,p,status,connection,device,country,work,overdue,unseen,ready,snapshot};
 }).filter(({u,device,country})=>(!staffFilter||u.id===staffFilter)&&(!gxTeam||u.accessRole===gxTeam)&&(!gxDevice||device===gxDevice)&&(!gxCountry||country===gxCountry)&&(!gxFind||u.name.toLowerCase().includes(gxFind.toLowerCase().trim())));
}
const gxMatchesStatus=(x,k)=>['Connected','Online'].includes(k)?connectedStatus(x.status):x.status===k;
const gxDelayed=x=>connectedStatus(x.status)&&x.connection.connection!=='confirmed'||x.status==='Checking status';
function gxVisible(all){return all.filter(x=>(!gxStatus||gxMatchesStatus(x,gxStatus))&&(!gxAlert||(gxAlert==='ready'?x.ready.length:gxAlert==='overdue'?x.overdue.length:gxAlert==='issues'?x.work.issues.length:gxAlert==='leads'?x.unseen.length:gxDelayed(x))))}
function gxCard(x,r,date){
 const {u,p,status,connection,overdue,work}=x,id=u.id;
 const connectionNote=gxDelayed(x)?'<small class="gxSub" data-connection-note>'+esc(connection.note)+'</small>':'';
 const mail=(...k)=>r.loaded?r.mail.filter(a=>k.includes(a.action)).length:'—';
 const title=`<div class="gxRow">${monitoringAvatar(u)}<button type="button" class="gxName" data-gx="overview" data-id="${esc(id)}">${esc(u.name)}<small>${esc(u.accessRole)}</small></button>${gxBtn('Manage','manage',id,'',`aria-label="Manage ${esc(u.name)}"`)}</div>`;
 const current=`<div class="gxBar" style="margin:13px 0 0">${gxPill(status)}<small>${esc(p.device||'Device unknown')} · ${esc(p.menu||'No page')}</small></div><p class="gxSub">Last server contact · ${gxDate(p.seen)}<br>Last interaction · ${gxDate(p.at)}</p>${connectionNote}${(()=>{const loc=state().workReport?.locations?.[id];return loc?`<small>Approx. shared location: ${esc(loc.latitude.toFixed(2))}, ${esc(loc.longitude.toFixed(2))} · updated ${gxDate(new Date(loc.updated_at).toISOString())}</small>`:'<small>Work location not shared or stale</small>';})()}`;
 const actions=`<div class="gxActions">${gxBtn('Assignments','assignments',id,'gxMain')}${gxBtn('Leads','leads',id)}${ctx.menuAllowed?.(id,'compliance')?gxBtn('Compliance','compliance',id):''}${gxBtn('Activity','activity',id)}${gxBtn('Staff 360°','overview',id)}</div>`;
 const clock=`data-monitor-time="${esc(id)}" data-date="${esc(date)}" data-period="${monitorPeriod}"`;
 if(gxMode==='Table')return `<tr><td>${title}</td><td>${gxPill(status)}${connectionNote}</td><td>${esc(p.device||'—')}</td><td ${clock}>${r.time}</td><td>${r.completedInPeriod}</td><td>${work.tasks.length}</td><td>${overdue.length}</td><td>${r.submitted}</td><td>${mail('Email opened')}</td><td>${mail('Email sent','Email reply sent')}</td><td>${actions}</td></tr>`;
 const mins=k=>r.loaded?duration((r.minutes[k]||0)*60000).slice(0,-3):'—';
 return `<article class="gxCard">${title}${current}
 ${gxGrid([['Signed in',r.time,clock],['Active',mins('Active')],['Idle',mins('Idle')]],'gxTimes')}
 <div class="gxKicker">Work · selected period</div>${gxGrid([['Submitted',r.submitted],['Completed',r.completedInPeriod],['Reviews',r.reviews.length],['Open due',r.open]])}
 <div class="gxKicker">Email</div>${gxGrid([['Opened',mail('Email opened')],['Sent¹',mail('Email sent','Email reply sent')],['Replies',mail('Email reply sent')],['Forwarded',mail('Email forwarded')]])}
 <div class="gxBar" style="margin-top:10px"><small>${work.tasks.length} open tasks now</small>${gxBtn(overdue.length+' overdue','overdue',id,overdue.length?'gxDanger':'')}</div>${actions}</article>`;
}
function monitor(){
 const s=state(), date=monitorDate||lagosDay(),[start,end]=periodRange(date,monitorPeriod),all=gxRows(s),rows=gxVisible(all);
 const loaded=s.workReport?.key===monitorPeriod+date;
 const counts=['Online','Active','Idle','Away','Offline','Checking status','Frozen','Suspended','Archived','Removed'];
 const count=k=>all.filter(x=>gxMatchesStatus(x,k)).length;
 const alert=(title,key,n)=>gxBtn(`${title} · ${n}`,'alert',key,n?'gxDanger':'',`aria-pressed="${gxAlert===key}"`);
 const cards=rows.map(x=>gxCard(x,staffSummary(s,x.u.id,monitorPeriod,date),date)).join('');
 const archived=s.staff.filter(u=>['archive','remove'].includes(u.monitorAccess?.kind)).length;
 const hist=admin()?s.applications.filter(a=>a.historical&&a.status==='Application submitted'&&(!a.submittedAt||!a.submittedBy)):[];
 const summary=rows.flatMap(x=>staffSummary(s,x.u.id,monitorPeriod,date).events).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return `<div class="gx" id="gxDesk"><section class="gxBoard"><div class="gxBar"><h2>Team overview</h2><small data-work-status>${loaded?'Activity report updated '+gxDate(s.workReport.reportServerTime||s.workReport.serverTime):'Loading live activity…'}</small></div><small>Live connection snapshot · ${gxDate(s.workReport?.serverTime)}${!s.workReport?.receivedAt||Date.now()-s.workReport.receivedAt>120000?' · awaiting fresh confirmation':''}</small>
 <div class="gxCounts">${['',...counts.filter(k=>count(k)||!gxShowArchive&&['Online','Active','Idle','Away','Offline'].includes(k))].map(k=>`<button type="button" data-gx="status" data-id="${esc(k)}" aria-pressed="${gxStatus===k}"><strong>${k?count(k):all.length}</strong>${k||'All staff'}</button>`).join('')}</div></section>
 <section class="gxPanel"><div class="gxBar"><h3>Attention required now</h3>${gxBtn('Clear filters','clear')}</div>
 <div class="gxActions">${alert('Overdue tasks','overdue',all.reduce((n,x)=>n+x.overdue.length,0))}${alert('Unattended leads','leads',all.reduce((n,x)=>n+x.unseen.length,0))}${alert('Open issues','issues',all.reduce((n,x)=>n+x.work.issues.length,0))}${alert('Ready to submit','ready',all.reduce((n,x)=>n+x.ready.length,0))}${alert('Delayed connections','connection',all.filter(gxDelayed).length)}</div></section>
 <section class="gxPanel"><div class="gxBar"><div class="gxActions" style="margin:0">${['day','week','month','year',monitorPeriod.startsWith('range:')?monitorPeriod:'range:'+date].map(p=>`<button type="button" data-monitor-period="${esc(p)}" aria-pressed="${p===monitorPeriod}">${p.startsWith('range:')?'Custom':p[0].toUpperCase()+p.slice(1)}</button>`).join('')}</div>
 <div class="gxRow">${gxBtn('Today','today')}${gxBtn('Yesterday','yesterday')}<input id="monitorDate" aria-label="Start or reference date" type="date" max="${lagosDay()}" value="${esc(date)}"></div></div>
 ${monitorPeriod.startsWith('range:')?`<label>Through<input id="gxThrough" type="date" min="${date}" max="${lagosDay()}" value="${monitorPeriod.slice(6)}"></label>`:''}
 <div class="gxFilters"><input id="gxFind" type="search" placeholder="Find staff" aria-label="Find staff" value="${esc(gxFind)}">${gxPick('All roles','team',s.staff.map(u=>u.accessRole),gxTeam)}${gxPick('All devices','device',['Desktop','Mobile','Unknown'],gxDevice)}${gxPick('All locations','country',['Nigeria','Ghana','Unspecified',...s.staff.map(u=>u.officeCountry||u.country)],gxCountry)}</div>
 <div class="gxBar" style="margin-top:12px"><small>${rows.length} staff · ${lagosDay(start)} – ${lagosDay(end-1)} · Lagos</small><div class="gxRow">${['Cards','Table'].map(t=>gxBtn(t,'mode',t,'',`aria-pressed="${gxMode===t}"`)).join('')}${gxBtn('Export','export','','',loaded&&rows.length?'':'disabled')}</div></div>
 ${archived?gxBtn(gxShowArchive?'Return to team':'Archived & removed · '+archived,'archiveView'):''}</section>
 ${!cards?'<div class="gxPanel">No staff match these filters.</div>':gxMode==='Table'?`<div class="gxScroll gxPanel"><table><thead><tr>${['Staff','Status','Device','Signed in','Done','Open now','Overdue','Submitted','Opened','Sent','Actions'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${cards}</tbody></table></div>`:`<div class="gxGrid">${cards}</div>`}
 <p class="gxSub">¹ Sent includes replies and forwards. Active and idle show sampled hours and minutes. Signed-in time includes inactivity. Online includes active, idle, away and signed-in staff with a delayed connection. A separate connection note identifies delayed verification. Offline means the session has ended or is not valid. Checking status is shown only when no reliable session information is available. Active and idle measure recorded interaction, not sign-in time. A dash means data is unavailable.</p>
 <details class="gxPanel"><summary>Activity timeline · ${summary.length}</summary>${timeline(summary)}</details>
 ${hist.length?`<details class="gxPanel"><summary>Historical submissions to verify · ${hist.length}</summary><p>Excluded from staff credit pending verified submission details.</p>${hist.map(a=>gxLine(s.leads.find(l=>l.id===a.leadId)?.name||a.id,a.school||'')).join('')}</details>`:''}</div>`;
}
const gxOpen=(label,act,id)=>`<button type="button" data-act="${act}" data-id="${esc(id)}">${esc(label)}</button>`;
const gxRole=u=>u.id!==actor()&&u.accessRole!=='Owner'&&ctx.mayControl(u);
const gxDialog=(title,body)=>ctx.dialog(title,`<div class="gx gxDetail">${body}</div>`);
function gxStaff(u,tab){
 const s=state(),id=u.id,w=gxWork(s,id),date=monitorDate||lagosDay(),r=staffSummary(s,id,monitorPeriod,date);
 const tabs={overview:'Overview',assignments:'Assignments',tasks:'Tasks',attendance:'Attendance',activity:'Activity',email:'Email',leads:'Leads',admissions:'Admissions',...(ctx.menuAllowed?.(id,'compliance')?{compliance:'Compliance'}:{}),referrals:'Referrals',...(admin()?{finance:'Payments'}:{}),...(gxRole(u)||actor()===id?{hr:'HR & appraisal'}:{}),security:'Access'};
 if(!Object.hasOwn(tabs,tab))return;
 const leads=linkedMonitorLeads(s,id),ids=new Set(leads.map(l=>l.id));
 const apps=s.applications.filter(x=>ids.has(x.leadId)),appIds=new Set(apps.map(x=>x.id));
 const tasks=s.tasks.filter(x=>x.staffId===id),payments=(s.payments||[]).filter(x=>appIds.has(x.appId)||x.staffId===id);
 const refs=(s.referrals||[]).filter(x=>x.createdBy===id||x.staffId===id||x.relationshipId===id);
 const p=s.presence?.[id]||{},connection=presenceDetails(s,id),hdr=`<div class="gxBar">${gxPill(gxStatusOf(s,u))}<small>${esc(u.accessRole)}</small>${gxBtn('Manage','manage',id)}</div><p class="gxSub">${esc(connection.note)}</p><div class="gxActions">${Object.entries(tabs).map(([k,v])=>gxBtn(v,k,id,'',`aria-pressed="${tab===k}"`)).join('')}</div>`;
 const section=(title,rows,fn)=>`<details open style="margin-top:15px"><summary>${title} · ${rows.length}</summary>${rows.map(fn).join('')||'<p class="gxSub">No records</p>'}</details>`;
 const task=x=>gxLine(x.text,`${x.day} · ${x.done?'Completed':x.day<lagosDay()?'Overdue':'Open'}`,gxOpen('Open','taskFollowup',x.id));
 const app=x=>gxLine(s.leads.find(l=>l.id===x.leadId)?.name||x.id,[x.school,x.status].filter(Boolean).join(' · '),gxOpen('Open','app',x.id));
 const lead=x=>gxLine(x.name,x.status,gxOpen('Open','lead',x.id));
 const today=lagosDay(),period=periodRange(date,monitorPeriod).map((v,i)=>lagosDay(v-i)).join(' – ');
 const info=`<p class="gxSub" style="margin-top:16px">${period} · Lagos</p>`;
 const event=x=>{
  const kind=apps.some(a=>a.id===x.recordId)?'app':ids.has(x.recordId)?'lead':tasks.some(t=>t.id===x.recordId)?'taskFollowup':'';
  return gxLine(x.action,gxDate(x.at),kind?gxOpen('View',kind,x.recordId):'');
 };
 let body='';
 if(tab==='overview'){
  const focus=/Marketing/i.test(u.accessRole)?['Linked referrals',refs.length]:/Visa/i.test(u.accessRole)?['Visa assignments',w.visas.length]:/Admission/i.test(u.accessRole)?['Applications assigned',apps.length]:['Linked leads',leads.length];
  body=info+gxGrid([['Completed',r.completedInPeriod],['Submitted',r.submitted],['Reviews',r.reviews.length],['Mail events',r.loaded?r.mail.length:null]])+gxLine('Currently assigned',focus.join(' · '))+gxLine('Overdue tasks',w.tasks.filter(t=>t.day<today).length,gxBtn('Review','overdue',id))+gxLine('Last interaction',gxDate(p.at)+' · '+(p.menu||'—'))+gxLine('Signed-in time',r.time)+gxLine('Email',u.email||'—');
 }
 if(tab==='attendance')body=info+gxLine('Signed in',r.time)+['Active','Idle','Away'].map(k=>gxLine(k+' · sampled',r.loaded?duration((r.minutes[k]||0)*60000):'Unavailable')).join('')+gxLine('Last connection',gxDate(p.seen)+' · '+(p.device||'Unknown device'))+section('Session history',r.events.filter(e=>['login','logout'].includes(e.kind)),event);
 if(tab==='assignments')body=section('Ready to submit',apps.filter(a=>!a.historical&&ctx.readyCase?.(a)),app)+section('Open tasks',w.tasks,task)+section('Open issues',w.issues,x=>gxLine(x.title,gxDate(x.createdAt),gxOpen('Review','reviewIssue',x.id)))+section('Current leads',w.leads,lead)+section('Applications',apps.filter(x=>!x.historical),app)+section('Visas',w.visas,x=>gxLine(x.status,s.leads.find(l=>l.id===x.leadId)?.name||'',gxOpen('Open','visa',x.id)));
 if(tab==='tasks')body=section('Open tasks',w.tasks,task)+section('Completed assignments',tasks.filter(t=>t.done),task);
 if(tab==='activity')body=info+section('Activity',r.events.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)),event);
 if(tab==='email')body=info+(r.loaded?section('Mail events',r.mail,event):'Waiting for mail activity. Reopen after the next refresh.');
 if(tab==='leads'){
  const active=leads.filter(l=>!l.historical&&!l.archivedAt&&!l.archived&&!l.testRecord&&!['Rejected','Cancelled','Enrolled'].includes(l.status));
  body=info+gxGrid([['Linked leads',leads.length],['Open leads',active.length],['Unattended',active.filter(l=>!l.attendedAt).length]])+section('Open leads',active,lead)+section('Other linked leads',leads.filter(l=>!active.includes(l)),lead);
 }
 if(tab==='compliance'){
  const cases=ctx.complianceCases?.(id)||[];
  const reviewed=s.applications.filter(x=>x.complianceApproval?.by===id&&Date.parse(x.complianceApproval.at)>=periodRange(date,monitorPeriod)[0]&&Date.parse(x.complianceApproval.at)<periodRange(date,monitorPeriod)[1]);
  const caseRow=x=>gxLine(s.leads.find(l=>l.id===x.leadId)?.name||x.id,[x.school,x.complianceApproval?.status].filter(Boolean).join(' · '),gxOpen('Open','reviewCase',x.id));
  body=info+gxGrid([['Pending compliance review',cases.length],['Decisions in period',reviewed.length]])+section('Pending review · within assigned access',cases,caseRow)+section('Recorded decisions in period',reviewed,caseRow);
 }
 if(tab==='admissions')body=section('Linked applications',apps,app)+section('Submitted by this person',s.applications.filter(x=>x.submittedBy===id),app);
 if(tab==='referrals')body=section('Linked referrals',refs,x=>gxLine(x.name||x.company||'Referral',x.accessStatus||x.status||''));
 if(tab==='finance')body='<p class="gxSub">Linked payments are not attributed revenue.</p>'+section('Linked payments',payments,x=>gxLine((x.currency||'')+' '+Number(x.amount||0).toLocaleString(),x.status,gxOpen('Open','payment',x.id)));
 if(tab==='hr')body=section('Appraisals',(s.appraisals||[]).filter(x=>x.staffId===id),x=>gxLine(x.title,x.rating||x.body))+section('Queries',(s.queries||[]).filter(x=>x.staffId===id),x=>gxLine(x.title,x.status||''))+section('Leave records',(s.leaves||[]).filter(x=>x.staffId===id),x=>gxLine(x.type||'Leave',x.status||''));
 if(tab==='security')body=gxLine('Account',u.monitorAccess?.kind|| (u.frozen?'Frozen':u.loggedOut?'Ended':'Enabled'))+(u.monitorAccess?.until?gxLine('Suspended until',gxDate(u.monitorAccess.until)):'')+section('Account history',(s.activityLog||[]).filter(x=>x.kind==='staff'&&x.recordId===id),event);
 gxDialog('Staff 360° · '+u.name,hdr+body);
}
function gxManage(u){
 const id=u.id,control=gxRole(u),owner=me().accessRole==='Owner',kind=u.monitorAccess?.kind;
 const action=(title,key,css='')=>gxBtn(title,key,id,css);
 const canTask=!u.frozen&&id!==actor()&&(admin()||u.managerId===actor());
 const manage=control&&(!kind||kind==='freeze'||admin())&&(kind!=='remove'||owner);
 gxDialog('Manage · '+u.name,`<p class="gxSub">${esc(u.accessRole)} · ${esc(gxStatusOf(state(),u))}</p>
 <div class="gxMenus">${action('Staff 360°','overview')}${action('Assignments','assignments')}${control||actor()===id?action('Edit profile','profile'):''}${id!==actor()?action('Send message','message'):''}${canTask?action('Assign task','assign'):''}${control?action('Appraise','appraise')+action('Issue query','query'):''}</div>
 ${manage?`<div class="gxKicker">Account access</div><div class="gxMenus">${kind||u.frozen||u.loggedOut?action('Restore access','restore'):action('End session','end')+action('Freeze','freeze')+(admin()?action('Suspend','suspend'):'')}${owner&&kind!=='remove'?action('Reset password','password'):''}</div>
 ${admin()&&kind!=='remove'?`<div class="gxKicker">Work handover</div><div class="gxMenus">${action('Reassign work','transfer')}${kind!=='archive'?action('Archive account','archive'):''}${owner?action('Remove account','remove','gxDanger'):''}</div>`:''}`:''}`);
}
function gxConfirm(u,action){
 if(!gxRole(u))return;
 if((u.monitorAccess?.kind==='remove'&&me().accessRole!=='Owner')||(!admin()&&['archive','suspend'].includes(u.monitorAccess?.kind)))return ctx.toast('Higher access is required.');
 const w=gxWork(state(),u.id),locked=['archive','remove'].includes(action)&&w.count>0;
 const titles={freeze:'Freeze access',end:'End session',restore:'Restore access',archive:'Archive account',remove:'Remove account access',transfer:'Reassign work',suspend:'Suspend account'};
 const choices=state().staff.filter(v=>v.id!==u.id&&v.accessRole===u.accessRole&&!v.frozen&&!v.loggedOut);
 const handover=`<p class="gxSub">${w.tasks.length} open tasks · ${w.issues.length} issues · ${w.leads.length} linked leads · ${w.visas.length} visa assignments</p>`;
 if(locked)return gxDialog('Handover required',handover+gxBtn('Review assignments','assignments',u.id)+gxBtn('Reassign work','transfer',u.id));
 const notes={end:'The current session will close. The staff member can sign in again.',freeze:'Sign-in will be blocked until authorised restoration.',restore:'The staff member can sign in again.',suspend:'Access automatically resumes after the selected number of days.',archive:'Access will be blocked. The profile moves to the archive with its history.',remove:'Revoke access and remove this account from the active monitoring list. Historical records are retained. Only the Owner can restore access.',transfer:'All listed work will move to the selected colleague. Historical submission credit stays unchanged.'};
 gxDialog(titles[action],`<p>${esc(notes[action])}</p><form id="gxConfirm">
 ${action==='transfer'?handover+`<label>New colleague · same role<select name="to" required><option value="">Choose colleague</option>${choices.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></label>${!choices.length?'No eligible colleague is available.':''}`:''}
 ${action==='suspend'?'<label>Duration in days<input type="number" name="days" required min="1" max="365" value="1"></label>':''}
 <label>Reason<textarea name="reason" minlength="5" maxlength="400" required></textarea></label>
 <label>Type ${esc(u.name)} to confirm<input name="confirmName" autocomplete="off" required></label>
 <p role="alert"></p><div class="gxActions">${gxBtn('Cancel','manage',u.id)}<button type="submit" class="gxMain">${titles[action]}</button></div></form>`);
 const f=document.getElementById('gxConfirm');
 f.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();
  const btn=f.querySelector('[type=submit]');if(btn.disabled)return;
  btn.disabled=true;
  try{
   const b=Object.fromEntries(new FormData(f));
   if(b.confirmName!==u.name)throw Error('The name does not match.');
   await ctx.flush();if(ctx.failed())throw Error('Resolve unsaved changes first.');
   const res=await fetch('/api/gryn/modules/staff-control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...b,id:u.id,days:Number(b.days),count:w.count,action,expected:u.monitorAccess?.kind||(u.frozen?'freeze':u.loggedOut?'end':'active'),version:u.sessionVersion||0})});
   const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||'Unable to confirm the change.');
   document.querySelector('#dialog').close();location.reload();
  }catch(err){f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false}
 };
}
function gxRefresh(){ctx.render()}
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.dataset.gxFilter){
  switch(t.dataset.gxFilter){case 'team':gxTeam=t.value;break;case 'device':gxDevice=t.value;break;case 'country':gxCountry=t.value;break}
  gxRefresh();
 }
 if(t.id==='monitorDate'||t.id==='gxThrough'){
  if(!t.value||!t.validity.valid)return;
  if(t.id==='monitorDate')monitorDate=t.value;
  if(monitorPeriod.startsWith('range:')){
   const start=monitorDate||lagosDay(),end=t.id==='gxThrough'?t.value:monitorPeriod.slice(6);
   if(Date.parse(end)-Date.parse(start)>365*86400000){ctx.toast('Choose a range of up to 366 days.');monitorPeriod='range:'+start}
   else monitorPeriod='range:'+(end<start?start:end);
  }
  gxRefresh();
 }
});
document.addEventListener('input',e=>{
 if(e.target.id!=='gxFind')return;
 gxFind=e.target.value;const pos=e.target.selectionStart;gxRefresh();
 const f=document.getElementById('gxFind');if(f){f.focus({preventScroll:true});f.setSelectionRange(pos,pos)}
});
document.addEventListener('click',async e=>{
 const period=e.target.closest('[data-monitor-period]')?.dataset.monitorPeriod;
 if(period){monitorPeriod=period;return gxRefresh()}
 const b=e.target.closest('[data-gx]');if(!b)return;
 const op=b.dataset.gx,id=b.dataset.id,s=state(),u=s.staff.find(x=>x.id===id);
 try{
  if(op==='status'){gxStatus=id;gxAlert='';return gxRefresh()}
  if(op==='alert'){gxAlert=gxAlert===id?'':id;gxStatus='';return gxRefresh()}
  if(op==='mode'){gxMode=id;return gxRefresh()}
  if(op==='today'||op==='yesterday'){monitorDate=op==='today'?'':lagosDay(Date.now()-86400000);monitorPeriod='day';return gxRefresh()}
  if(op==='clear'||op==='archiveView'){gxShowArchive=op==='archiveView'&&!gxShowArchive;gxTeam=gxDevice=gxFind=gxStatus=gxCountry=gxAlert=staffFilter='';return gxRefresh()}
  if(op==='export')return gxDialog('Export filtered team',`<p class="gxSub">Current filters · ${gxVisible(gxRows(s)).length} staff</p><div class="gxActions">${['csv','xlsx','pdf'].map(fmt=>gxBtn(fmt.toUpperCase(),'download',fmt)).join('')}</div>`);
  if(op==='download'&&['csv','xlsx','pdf'].includes(id))return await downloadStaffReport(s,gxVisible(gxRows(s)).map(x=>x.u),monitorPeriod,monitorDate||lagosDay(),id);
  if(!u)return;
  if(op==='manage')return gxManage(u);
  if(op==='overdue')return gxDialog('Overdue · '+u.name,gxWork(s,id).tasks.filter(t=>t.day<lagosDay()).map(t=>gxLine(t.text,t.day,gxOpen('Open','taskFollowup',t.id))).join('')||'No overdue tasks.');
  if(['freeze','restore','end','transfer','archive','remove','suspend'].includes(op))return gxConfirm(u,op);
  if(op==='message'){recipient=id;document.querySelector('#dialog').close();return ctx.go('chat')}
  if(op==='assign')return ctx.dialog('Assign task · '+u.name,`<input type="hidden" name="staffId" value="${esc(id)}"><label>Due date<input name="day" type="date" value="${lagosDay()}" required></label><label>Task description<textarea name="text" required maxlength="500"></textarea></label>`,'assignDailyTask');
  if(op==='profile')return await ctx.open('staffProfile',id);
  if(op==='query'||op==='appraise'||op==='password'){
    if(!gxRole(u))return;
    await ctx.open(op==='query'?'newQuery':op==='appraise'?'newAppraisal':'passwordReset',id);
    const f=document.querySelector('#dialogbody select[name="'+(op==='password'?'email':'staffId')+'"]');
    if(f)f.value=op==='password'?u.email||'':id;
    return;
  }
  gxStaff(u,op);
 }catch(err){ctx.toast(err.message)}
});
setInterval(()=>{
 if(document.hidden||!document.getElementById('gxDesk'))return;
 for(const el of document.querySelectorAll('[data-monitor-time]'))el.textContent=duration(workTotal(state(),el.dataset.monitorTime,el.dataset.period,el.dataset.date));
},1000);
function timeline(rows){return `<div class="activity-timeline">${rows.map(x=>`<article><small>${new Date(x.at).toLocaleString('en-GB',{timeZone:'Africa/Lagos'})+' WAT'} · ${esc(name(x.actorId))}</small><p>${esc(x.action)}</p></article>`).join('')||'<p>No recorded changes yet.</p>'}</div>`;}
function openQuick(id=recipient){recipient=id;const tpl=document.createElement('template');tpl.innerHTML=chat();const pane=tpl.content.querySelector('.quick-chat');pane.querySelector('#quickRecipient').id='quickRecipientPopup';pane.querySelector('[data-ops="quickOpen"]')?.remove();ctx.dialog('Chat with '+name(recipient),'<div class="conversation-popout" data-live-quick="'+esc(recipient)+'">'+pane.innerHTML+'</div>');document.querySelector('#dialog textarea[name="body"]')?.focus();const history=document.querySelector('#dialog .quick-history');if(history)history.scrollTop=history.scrollHeight;}
function refreshOpenQuick(snapshot){const target=document.querySelector('#dialog [data-live-quick]');if(!target)return;recipient=target.dataset.liveQuick;const tpl=document.createElement('template');tpl.innerHTML=chat(snapshot);const fresh=tpl.content.querySelector('.quick-history'),history=target.querySelector('.quick-history');if(fresh&&history&&history.innerHTML!==fresh.innerHTML){const near=history.scrollHeight-history.scrollTop-history.clientHeight<80;history.innerHTML=fresh.innerHTML;if(near)history.scrollTop=history.scrollHeight;}const next=tpl.content.querySelector('[data-read-chat]'),current=target.querySelector('[data-read-chat]');if(current&&!next)current.remove();else if(next&&current){current.dataset.readChat=next.dataset.readChat;current.textContent=next.textContent;}else if(next)target.querySelector('.quick-history')?.before(next);}
function chat(s=state()){const others=s.staff.filter(x=>x.id!==actor());if(!others.some(x=>x.id===recipient))recipient=others[0]?.id||'';const messages=(s.quickMessages||[]).filter(x=>x.from===actor()&&x.to===recipient||x.to===actor()&&x.from===recipient);const displayed=new Set(messages.slice(-100).filter(m=>m.to===actor()).map(m=>m.id)),unread=unreadChat(s.notifications).filter(n=>displayed.has(n.recordId));return `<section class="panel quick-chat"><div class="panel-head"><div><span class="eyebrow">QUICK CONVERSATIONS</span><h2>Team chat</h2></div><div class="inline-actions">${admin()?btn('Broadcast message','broadcast'):''}${btn('Start voice / video meeting','meetingCreate')}</div></div><label class="enhance-field">Chat with<select id="quickRecipient">${others.map(x=>`<option value="${esc(x.id)}" ${x.id===recipient?'selected':''}>${esc(x.name)} · ${esc(x.accessRole)}${unreadChat(s.notifications).filter(n=>s.quickMessages.some(m=>m.id===n.recordId&&m.from===x.id)).length?' · '+unreadChat(s.notifications).filter(n=>s.quickMessages.some(m=>m.id===n.recordId&&m.from===x.id)).length+' unread':''}</option>`).join('')}</select></label><button type="button" data-ops="quickOpen" class="secondary">Open conversation</button>${unread.length?`<button type="button" data-read-chat="${esc(unread.slice(0,500).map(n=>n.id).join(','))}">Mark displayed messages as read (${unread.length})</button>`:''}<div class="quick-history" aria-label="Conversation with selected colleague">${messages.slice(-100).map(m=>`<article class="quick-bubble ${m.from===actor()?'mine':''}">${avatar(m.from,name(m.from))}<small>${esc(name(m.from))}${m.broadcast?' · Broadcast':''}</small><p>${renderChatBody(m.body)}</p><time>${new Date(m.at).toLocaleString()}</time></article>`).join('')||'<p class="empty">Start a quick conversation with this colleague.</p>'}</div><form data-ops-form="quickSend"><label class="enhance-field">Message<textarea name="body" required maxlength="12000" placeholder="Write a quick message…"></textarea></label><button class="primary">Send message</button></form></section><section class="panel"><h2>Voice & video meetings</h2><p data-call-readiness role="status">Checking calling setup…</p><button type="button" class="secondary" data-recheck-calling>Check calling connection again</button>${s.meetings.map(m=>`<div class="record-line"><div><strong>${esc(m.title)}</strong><small>${esc(m.mode)} · ${esc(m.status)} · ${new Date(m.createdAt).toLocaleString()}</small></div>${m.report?btn('Read report','meetingReport',m.id):`<a class="secondary smallbtn" href="/meeting.html?id=${encodeURIComponent(m.id)}" target="_blank" rel="noopener">Open meeting</a>`}</div>`).join('')||'<p class="fine">No meetings yet.</p>'}</section><div class="inbox-divider"><h2>Message inbox</h2></div>`;}
function settings(){if(!admin())return '';return `<section class="panel"><h2>Shared school directory</h2>${state().schoolCatalogueImport?`<p class="fine">Latest import: ${esc(state().schoolCatalogueImport.filename)} · ${state().schoolCatalogueImport.routeEntries} route entries across ${state().schoolCatalogueImport.destinations} destinations. Names and route variants follow the uploaded workbook.</p>`:''}<p>${(state().schools||[]).length} school names available across Admin, Staff, Agent and Student, including the uploaded partner workbook. Add the names from your school document, one name per line. Use School name | Country to add a school or update its destination. Existing names and historical applications are retained.</p><form data-ops-form="schools">${area('School names (one per line · School name | Country)','names')}<button class="primary">Add school names</button></form></section>${importPanel()}`;}
let reconcileData=null;
function importPanel(){return `<section class="panel"><h2>Reconcile New General Student workbook</h2><p>Update existing historical student referrals and responsible CRM staff. Exact matches only; missing aliases, duplicate cases and changed referral ownership are held for review.</p><form data-ops-form="reconcilePreview"><label>Prepared workbook data (JSON)<input type="file" name="reconciliation" accept=".json,application/json" required></label><button type="submit" class="primary">Preview matches</button></form></section><section class="panel"><h2>Import historical cases · Admin only</h2><a href="/templates/gryn-historical-import.csv" class="secondary smallbtn" download>Download CSV template</a><details><summary>Required format and supported values</summary><p>Required: external_id, name, country, school, course, intake, intake_year, status, staff_email, created_at. Keep all optional columns, even when blank. Dates: YYYY-MM-DD, not in the future. Intake: January, May or September. Intake year: 1900 through ${new Date().getFullYear()}. Use a single staff account email such as staff2@test.com. submitted_at is required for Application submitted. offer_received_at records historical offers.</p></details><form data-ops-form="importPreview"><label class="enhance-field">Completed CSV<input type="file" name="csv" accept=".csv,text/csv" required></label><button class="primary">Validate & preview import</button></form></section>`;}
function newsPanel(){return `<section class="panel study-news"><div class="panel-head"><div><span class="eyebrow">STUDY ABROAD WATCH</span><h2>Destination news</h2></div><select id="newsDestination" aria-label="News destination">${['USA','UK','Australia','New Zealand','Canada','Spain','France','Malta','Ireland','Europe'].map(x=>`<option ${x===destination?'selected':''}>${x}</option>`).join('')}</select></div><div id="newsArticles">Loading headlines…</div></section>`;}
function drawNews(d){const el=document.querySelector('#newsArticles');if(!el)return;el.innerHTML=`${d.stale?'':''}${d.sources?.some(x=>!x.available)?'<p class="hint">Some news sources could not be refreshed. No expired stories are shown.</p>':''}<p class="fine">${d.fetchedAt?'Fetched '+new Date(d.fetchedAt).toLocaleString():''}</p><div class="news-grid">${d.articles?.filter(x=>!x.expiresAt||Date.parse(x.expiresAt)>Date.now()).map(x=>`<a class="news-card" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><small>${esc(x.source)} · ${(x.dateBasis==='first indexed'?'Indexed ':'')+new Date(x.publishedAt||x.indexedAt).toLocaleDateString()}</small><h3>${esc(x.title)}</h3><span>Read article ↗</span></a>`).join('')||''}</div>`;}
function update(manual=false){
 const box=document.querySelector('#newsArticles');
 if(!box)return;
 const selected=destination,cached=newsCache[selected];
 const offer=label=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=()=>update(true);box.append(b);};
 if(cached)drawNews(cached);
 if(navigator.onLine===false||document.hidden){if(!cached)box.textContent='News paused. ';offer('Load news');return;}
 if(!manual&&cached&&Date.now()-cached.received<900000)return;
 if(!manual&&lowData()){if(!cached)box.textContent='Low data mode · ';offer('Load news');return;}
 if(newsPending.has(selected))return;
 newsPending.add(selected);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
 fetch('/api/gryn/news?destination='+encodeURIComponent(selected),{signal:controller.signal})
 .then(r=>{if(!r.ok)throw Error();return r.json();})
 .then(d=>{newsCache[selected]={...d,received:Date.now()};if(selected===destination)drawNews(d);})
 .catch(()=>{if(selected===destination&&box.isConnected){if(!cached)box.textContent='News unavailable. ';offer('Retry news');}})
 .finally(()=>{clearTimeout(timeout);newsPending.delete(selected);});
}
document.addEventListener('change',e=>{if(e.target.id==='quickRecipient'){recipient=e.target.value;ctx.render();openQuick(recipient);}if(e.target.id==='quickRecipientPopup'){openQuick(e.target.value);}if(e.target.id==='newsDestination'){destination=e.target.value;ctx.render();}if(e.target.id==='activityStaff'){staffFilter=e.target.value;ctx.render();}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-ops]');if(!b)return;try{const op=b.dataset.ops,id=b.dataset.id;if(op==='person')gxStaff(state().staff.find(x=>x.id===id),'assignments');if(op==='assignApplication'&&teamWorkflow(state())){
 const a=state().applications.find(x=>x.id===id),l=state().leads.find(x=>x.id===a?.leadId);
 if(!canAssignAdmissions(state(),actor(),l))throw Error('Assignment access required.');
 const current=admissionOfficer(state(),l);
 const choices=state().staff.filter(u=>canAssignAdmissions(state(),actor(),l,u.id)).sort((a,b)=>a.name.localeCompare(b.name));
 if(!choices.length)throw Error('No eligible Admissions staff in your scope. Contact Operations.');
 ctx.dialog('Allocate Admissions · '+l.name,`<form data-ops-form="assignApplication"><input type="hidden" name="appId" value="${esc(id)}"><p>This officer processes all applications for this student. Lead ownership and the Marketing relationship stay separate.</p><label>Assigned Processing Officer<select name="staffId" required><option value="">Choose staff member</option>${choices.map(u=>`<option value="${esc(u.id)}" ${current?.id===u.id?'selected':''}>${esc((u.id===actor()?'Assign to myself · ':'')+u.name+' · '+u.accessRole)}</option>`).join('')}</select></label><button class="primary">Save assignment</button></form>`);return;
 }if(op==='assignApplication'&&workflowActive(state())){if(!isMarketing(state(),actor()))throw Error('Only Marketing assigns leads to Admissions.');ctx.dialog('Marketing · assign Admissions',`<form data-ops-form="assignApplication"><input type="hidden" name="appId" value="${esc(id)}"><label>Admission Officer<select name="staffId" required><option value="">Choose Admission Officer</option>${state().staff.filter(u=>u.accessRole==='Admission Team'&&!u.frozen&&!u.loggedOut).map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label><button class="primary">Assign for processing</button></form>`);return;}if(op==='assignApplication'){if(!admin()&&me().accessRole!=='Relationship Management')throw Error('Assignment access required.');const a=state().applications.find(x=>x.id===id),l=state().leads.find(x=>x.id===a.leadId);ctx.dialog('Assign application · '+l.name,`<form data-ops-form="assignApplication"><input type="hidden" name="appId" value="${esc(id)}"><label class="enhance-field">Assign to<select name="staffId" required>${['Relationship Management','Marketing Team','Admission Team'].map(role=>`<optgroup label="${esc(role)}">${state().staff.filter(u=>u.accessRole===role&&!u.frozen&&!u.loggedOut&&(admin()||u.id===actor()||u.managerId===actor())).map(u=>`<option value="${esc(u.id)}" ${u.id===l.staffId?'selected':''}>${esc(u.name)} · ${esc(u.email)}</option>`).join('')}</optgroup>`).join('')}</select></label><label class="enhance-field">Relationship Manager monitoring<select name="relationshipId"><option value="">Use assignee’s manager / existing supervisor</option>${state().staff.filter(u=>u.accessRole==='Relationship Management').map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label><button class="primary">Save assignment</button></form>`);}if(op==='profiles'){document.querySelector('#dialog').close();ctx.go('staff');}if(op==='quickOpen')openQuick();if(op==='broadcast')ctx.dialog('Send mandatory broadcast',`<form data-ops-form="broadcast"><label>Audience<select name="audience"><option value="staff">All staff</option><option value="agents">All active agents</option><option value="both">All staff and active agents</option></select></label>${area('Broadcast message','body')}<button class="primary">Send broadcast</button></form>`);if(op==='meetingCreate')ctx.dialog('Start a team meeting',`<form data-ops-form="meetingCreate">${field('Meeting title','title')}<label class="enhance-field">Call type<select name="mode"><option value="video">Video meeting</option><option value="audio">Voice meeting</option></select></label><fieldset><legend>Invite colleagues</legend>${state().staff.filter(x=>x.id!==actor()).map(x=>`<label class="meeting-invite"><input type="checkbox" name="participants" value="${esc(x.id)}"> ${esc(x.name)} · ${esc(x.accessRole)}</label>`).join('')}</fieldset><button class="primary">Create meeting</button></form>`);if(op==='meetingReport'){const m=state().meetings.find(x=>x.id===id),r=m.report;ctx.dialog('Meeting report · '+m.title,`<p>${esc(r.source)}</p><p>${esc(r.startedAt)} → ${esc(r.endedAt)}</p><h3>Attendance</h3>${r.attendance.map(x=>`<p>${esc(x.name)} · ${new Date(x.joinedAt).toLocaleString()} → ${new Date(x.leftAt).toLocaleString()}</p>`).join('')||'<p>No authenticated joins recorded.</p>'}<h3>Notes</h3><p class="preserve">${esc(r.notes||'No notes saved.')}</p><h3>Decisions</h3><p class="preserve">${esc(r.decisions||'None recorded.')}</p><h3>Action items</h3><p class="preserve">${esc(r.actions||'None recorded.')}</p>${btn('Download report','reportDownload',id)}`);}if(op==='reportDownload'){const r=state().meetings.find(x=>x.id===id).report,blob=new Blob([JSON.stringify(r,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='meeting-report-'+id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}if(op==='reconcileCommit'){if(!reconcileData)throw Error('Preview again.');const f=document.querySelector('[data-reconciliation-review]');if(!f?.querySelector('[name=confirm]').checked)throw Error('Confirm the selected allocations.');const selected=[...f.querySelectorAll('[name=selected]:checked')].map(x=>x.value);if(!selected.length)throw Error('Choose at least one student.');b.disabled=true;const d=await post('student-reconciliation',{rows:reconcileData.rows,version:reconcileData.version,selected,confirm:true,commit:true});reconcileData=null;document.querySelector('#dialog').close();ctx.toast('Reconciled '+d.count+' existing students.');return;}if(op==='importCommit'){b.disabled=true;const d=await post('historical-import',{csv:importText,commit:true});importText='';document.querySelector('#dialog').close();ctx.toast('Imported '+d.count+' historical cases.');}}catch(err){ctx.toast(err.message);b.disabled=false;}});
document.addEventListener('submit',async e=>{const f=e.target;if(!f.dataset.opsForm)return;e.preventDefault();const button=f.querySelector('button');button.disabled=true;try{const d=Object.fromEntries(new FormData(f)),op=f.dataset.opsForm;if(op==='reconcilePreview'){const rows=JSON.parse(await f.elements.reconciliation.files[0].text());const r=await post('student-reconciliation',{rows});reconcileData={rows,version:r.version};const ready=[...new Map(r.rows.filter(x=>x.status==='Ready').map(x=>[x.leadId,x])).values()];ctx.dialog('Review workbook reconciliation',`<p>${r.rows.length} source rows · ${ready.length} students ready · ${r.rows.filter(x=>x.status==='Review required').length} rows need review. No changes have been made.</p><div data-reconciliation-review><label><input type="checkbox" name="confirm"> I have reviewed the selected student identities and authorise the assigned referrals to access their historical cases.</label><div class="tablewrap"><table><thead><tr><th>Apply</th><th>Source row</th><th>Student</th><th>Referral / staff</th><th>Result</th></tr></thead><tbody>${r.rows.map((x,i)=>`<tr><td>${x.status==='Ready'&&ready.find(y=>y.leadId===x.leadId)===x?`<input type="checkbox" name="selected" value="${esc(x.leadId)}" aria-label="Select ${esc(x.student)}">`:''}</td><td>${esc(x.row)}</td><td>${esc(x.student)}</td><td>${esc(x.changes.referralName||x.agent)} / ${esc(x.changes.staffName||x.staff)}</td><td>${esc(x.status)}: ${esc(x.reason)}</td></tr>`).join('')}</tbody></table></div></div>${btn('Apply selected reconciliations','reconcileCommit')}`);return;}if(op==='importPreview'){importText=await f.elements.csv.files[0].text();const r=await post('historical-import',{csv:importText});ctx.dialog('Review historical import',`<p>${r.count} rows validated. Confirm to create linked records. No existing records will be overwritten.</p><div class="tablewrap"><table><thead><tr><th>Student</th><th>School</th><th>Intake</th><th>Status</th><th>Staff</th></tr></thead><tbody>${r.rows.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.school)}</td><td>${esc(x.intake)} ${esc(x.year)}</td><td>${esc(x.status)}</td><td>${esc(x.staff)}</td></tr>`).join('')}</tbody></table></div>${btn('Confirm import','importCommit')}`);return;}const saved=await action({...d,action:op,recipient,participants:new FormData(f).getAll('participants')});if(op==='assignApplication'&&teamWorkflow(state())){
 const app=saved.state?.applications.find(x=>x.id===d.appId),lead=saved.state?.leads.find(x=>x.id===app?.leadId);
 if(lead&&admissionOfficer(saved.state,lead)?.id!==d.staffId)throw Error('Assignment could not be confirmed. Refresh and check the processing officer.');
 }
 document.dispatchEvent(new CustomEvent('gryn:form-saved',{detail:f}));if(op==='quickSend'&&f.closest('#dialog'))openQuick();if(['broadcast','meetingCreate','assignApplication'].includes(op))document.querySelector('#dialog').close();ctx.toast(op==='assignApplication'?'Staff assignment saved.':op==='meetingCreate'?'Meeting created. Open it from Chat.':'Changes saved.');}catch(err){ctx.toast(err.message)}finally{button.disabled=false;}});
return {monitor,manageAccount:gxConfirm,chat,openQuick,refreshOpenQuick,settings,importPanel,schoolField,countryField,intakeFields,newsPanel,update};}


