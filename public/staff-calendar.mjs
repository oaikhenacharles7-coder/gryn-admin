import {esc as e} from './view-controls.mjs';
import {requestJSON} from './network-retry.mjs';
const button=(op,label)=>`<button type="button" data-calendar-op="${op}" class="secondary">${label}</button>`;
export function content(data,mode){
 const {people,requests,archives,today,actor,review,tasks}=data;
 if(mode==='reports')return '<h3>Weekly and monthly performance</h3><p>Monday to Sunday and calendar months · Lagos time. Work is credited to the recorded actor. No outstanding work is reset.</p>'+(
 archives.map(p=>`<details><summary>${e(p.kind)} · ${e(p.start)} – ${e(p.end)}</summary><div class="tablewrap"><table><thead><tr><th>Staff</th><th>Activity</th><th>Leads created</th><th>Follow-ups completed</th><th>Tasks closed</th></tr></thead><tbody>${p.staff.map(u=>`<tr><td>${e(u.name)}</td><td>${u.events}</td><td>${u.leads}</td><td>${u.followups}</td><td>${u.tasks}</td></tr>`).join('')}</tbody></table></div></details>`).join('')||'<p>No periods archived yet.</p>');
 const name=id=>e(people.find(p=>p.id===id)?.name||'Unavailable');
 const list=requests.slice().reverse().map(r=>{
  const own=r.owner===actor,cover=r.relief===actor,pending=r.status==='pending',open=pending||r.status==='approved';
  const decision=review&&!own&&!cover;
  return `<article class="noticeitem" data-request="${e(r.id)}"><strong>${name(r.owner)} · ${e(r.status)}</strong><p>${e(r.start)} – ${e(r.end)} · ${r.days} working days</p><p>Relief · ${name(r.relief)} · ${r.confirmed?'Handover confirmed':r.accepted?'Accepted, awaiting handover':'Awaiting acceptance'}</p>
   <p>${e(r.handover)}</p><p>${e(r.reviewNote)}</p>
   ${pending&&own?button('withdraw','Withdraw'):''}
   ${open&&cover&&!r.accepted&&today<=r.start?button('accept','Accept cover')+button('decline','Decline'):''}
   ${pending&&own&&r.accepted&&!r.confirmed?button('confirm','I confirm the handover'):''}
   ${decision&&open&&today<=r.end?`<label>Decision note<input name="note" maxlength="1200" placeholder="Required for refusal or recall"></label>${pending?(r.confirmed?`<label>Public holiday dates in this period<input name="holidays" placeholder="YYYY-MM-DD, YYYY-MM-DD"></label><label><input type="checkbox" name="eligibility"> I verified 12 months of service, holidays, staff level and suitable cover.</label>${button('approve','Approve')}`:'<p>Approval unlocks after acceptance and confirmation.</p>')+button('reject','Decline request'):button('recall','Recall leave')}`:''}
   ${r.tasks.map(t=>`<div data-task="${e(t.id)}"><p>Covering ${name(r.owner)} · ${e(t.text)}</p><label>Progress under your own name<textarea name="note" maxlength="1200"></textarea></label>${button('update','Save progress')}</div>`).join('')}</article>`;
 }).join('');
 return `<h3>Annual leave and relief cover</h3><p>${today.slice(0,4)} · ${data.balance} of 20 working days left. Next year · ${data.nextBalance} days left.</p>
 <details><summary>Request leave</summary><p>Give 14 days’ notice. Maximum 10 working days at once. No carryover. Blackout dates are 1 Dec–15 Jan, 15 Apr–15 May and 15 Aug–15 Sep.</p>
 <div class="formgrid"><label>First day<input type="date" name="start"></label><label>Last day<input type="date" name="end"></label><label>Relief officer<select name="relief"><option value="">Choose staff</option>${people.filter(p=>p.id!==actor).map(p=>`<option value="${e(p.id)}">${e(p.name)}</option>`).join('')}</select></label></div>
 <label>Handover instructions<textarea maxlength="1200" name="handover" placeholder="List deadlines and next steps. Do not include passwords or private documents."></textarea></label>
 ${tasks.length?'<p>Select tasks to share during leave. Your relief officer can add signed work notes.</p>':''}
 ${tasks.map(t=>`<label><input type="checkbox" name="task" value="${e(t.id)}"> ${e(t.text)}</label>`).join('')}${button('request','Send for review')}</details>
 ${list||'<p>No leave requests yet.</p>'}
 <details><summary>My private birthday greeting</summary><label>Month and day<input name="monthDay" placeholder="MM-DD" maxlength="5" value="${e(data.monthDay||'')}"></label><p>Leave blank and save to turn off.</p>${button('birthday','Save preference')}</details>`;
}
export function installCalendar({dialog,toast,flush,failed,actor}){
 document.addEventListener('click',async event=>{
  const open=event.target.closest('[data-calendar-open]');if(!open)return;
  const mode=open.dataset.calendarOpen,user=actor();
  dialog(mode==='reports'?'Performance archive':'Leave and cover','<section id="staffCalendar">Loading…</section>');
  const root=document.getElementById('staffCalendar'),url='/api/gryn/staff-calendar';
  const render=data=>{if(root.isConnected&&actor()===user&&data.actor===user)root.innerHTML=content(data,mode)};
  try{render(await requestJSON(url))}catch{root.textContent='Calendar unavailable. Please reopen to retry.';return}
  let busy=false;
  root.onclick=async ev=>{
   const b=ev.target.closest('[data-calendar-op]');if(!b||busy||actor()!==user)return;
   busy=true;b.disabled=true;
   const request=b.closest('[data-request]'),task=b.closest('[data-task]'),field=k=>(task||request||root).querySelector('[name="'+k+'"]'),value=k=>field(k)?.value.trim()||'';
   try{
    await flush();if(failed()||actor()!==user||!root.isConnected)throw Error('Reopen after syncing changes.');
    const op=b.dataset.calendarOp;
    const body=op==='request'?{op,start:value('start'),end:value('end'),relief:value('relief'),handover:value('handover'),taskIds:[...root.querySelectorAll('[name="task"]:checked')].map(x=>x.value)}:op==='birthday'?{op,monthDay:value('monthDay')}:{op,id:request.dataset.request,taskId:task?.dataset.task,note:value('note'),eligibility:!!field('eligibility')?.checked,holidays:value('holidays').split(',').map(x=>x.trim()).filter(Boolean)};
    render(await requestJSON(url,body,{attempts:1}));toast('Saved.');
   }catch(err){toast(err.message)}finally{busy=false;b.disabled=false}
  };
 });
}
