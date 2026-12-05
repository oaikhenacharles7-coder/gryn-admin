import {choices,directory,safeLink,blocksEmbedding} from './submission-routes.mjs';
const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function routeOptions(s,school){
 const rows=choices(s,school);
 return '<option value="">Select a platform</option>'+['Direct school','Partner platform'].map(kind=>`<optgroup label="${kind}">${rows.filter(r=>r.kind===kind).map(r=>`<option value="${E(r.id)}">${E(r.name)}</option>`).join('')}</optgroup>`).join('');
}
export function handoffMarkup(s,school){
 return `<section class="panel" data-handoff><h3>Application submission</h3><label>Submission platform<select name="submissionRoute">${routeOptions(s,school)}</select></label><p data-destination role="status">Select the school or partner handling this application.</p><button type="button" data-launch hidden>Start submission</button><div data-portal></div><div data-work-actions hidden><button type="button" data-event="progress">Record progress</button> <button type="button" data-event="blocked">Report portal unavailable</button></div></section>`;
}
export function bindHandoff(form,s,recordWork,mountPortal=(frame,url)=>{frame.src=url;}){
 const select=form.elements.submissionRoute,school=form.elements.school,launch=form.querySelector('[data-launch]'),confirm=form.querySelector('[data-submit-case]');
 if(!select||!launch||!confirm)return;
 const panel=form.querySelector('[data-portal]'),actions=form.querySelector('[data-work-actions]'),status=form.querySelector('[data-destination]');
 let previousSchool=school.value,generation=0,busy=false;
 function update(){
  generation++;confirm.hidden=true;actions.hidden=true;panel.replaceChildren();delete form.openedSubmissionRoute;
  if(previousSchool!==school.value){previousSchool=school.value;select.innerHTML=routeOptions(s,school.value);}
  const route=choices(s,school.value).find(r=>r.id===select.value);
  launch.hidden=!route;status.textContent=route?route.name+' · '+new URL(route.url).hostname:'Select the school or partner handling this application.';
 }
 async function perform(event){
  if(busy)return;
  const route=choices(s,school.value).find(r=>r.id===select.value);
  if(!route)return;
  const version=generation,url=safeLink(route.url);
  if(event==='start'&&blocksEmbedding(url))event='blocked';
  busy=true;launch.disabled=true;for(const b of actions.children)b.disabled=true;
  try{
   await recordWork(event,route);
   if(version!==generation||!form.isConnected)return;
   if(event==='blocked'){
    update();status.textContent='Portal unavailable inside the CRM. Your attempt was recorded. The application remains pending.';return;
   }
   if(event==='progress'){status.textContent='Progress recorded under your staff account.';return;}
   const frame=document.createElement('iframe');frame.title=route.name+' application portal';
   frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin allow-downloads');frame.referrerPolicy='no-referrer';
   frame.style.cssText='display:block;width:100%;height:65vh;border:1px solid currentColor;border-radius:8px';
   mountPortal(frame,url);panel.replaceChildren(frame);actions.hidden=false;launch.hidden=true;
   form.openedSubmissionRoute=route.id;confirm.hidden=false;
   status.textContent='Attempt recorded. Confirm only after the provider accepts the application. If sign-in or the form fails to load, report the portal unavailable.';
  }catch(error){status.textContent=error.message;}
  finally{busy=false;launch.disabled=false;for(const b of actions.children)b.disabled=false;}
 }
 select.onchange=update;school.addEventListener('input',update);school.addEventListener('change',update);
 launch.onclick=()=>perform('start');for(const b of actions.children)b.onclick=()=>perform(b.dataset.event);
 update();
}
export function adminList(s){
 return '<p>Maintain direct school links and partner platform entry points.</p><button type="button" data-act="editRoute">Add submission link</button>'+directory(s).map(r=>`<p><strong>${E(r.name)}</strong> · ${E(r.kind)} · ${E(new URL(r.url).hostname)} <button type="button" data-act="editRoute" data-id="${E(r.id)}">Edit link</button></p>`).join('');
}
export function adminFields(r={}){
 return `<input type="hidden" name="revision" value="${Number(r.revision)||0}"><label>Route type<select name="kind">${['Direct school','Partner platform'].map(v=>`<option ${v===r.kind?'selected':''}>${v}</option>`).join('')}</select></label><label>Platform name<input required maxlength="150" name="name" value="${E(r.name)}"></label><label>School name as shown in the application (direct routes)<input name="school" maxlength="200" value="${E(r.school)}"></label><label>Application form or portal URL<input name="url" type="url" required value="${E(r.url)}"></label><small>Use a stable HTTPS link. Leave passwords and applicant-specific links out of this directory.</small>`;
}
