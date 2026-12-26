import {directory,safeLink,blocksEmbedding} from './submission-routes.mjs';
const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const schoolKey=name=>String(name||'').trim().toLowerCase().replace(/^the /,'').replace(/\s+/g,' ');
export function platformList(s){
 const routes=directory(s),direct=routes.filter(r=>r.kind==='Direct school');
 const linked=new Set(direct.map(r=>schoolKey(r.school)));
 const schools=new Map();
 for(const school of s.schools||[]){
  const key=schoolKey(school.name);
  if(!key||school.directoryArchived||!school.direct||linked.has(key)||schools.has(key))continue;
  schools.set(key,{id:'catalogue-school:'+key,name:school.name,school:school.name,kind:'Direct school'});
 }
 return [...direct,...schools.values()].sort((a,b)=>a.school.localeCompare(b.school)||a.name.localeCompare(b.name))
  .concat(routes.filter(r=>r.kind==='Partner platform'));
}
export function routeOptions(s,school){
 const rows=platformList(s);
 if(school&&!rows.some(r=>r.kind==='Direct school'&&schoolKey(r.school)===schoolKey(school)))rows.unshift({id:'catalogue-school:'+schoolKey(school),name:school,school,kind:'Direct school'});
 return '<option value="">Select a school or partner platform</option>'+['Direct school','Partner platform'].map(kind=>`<optgroup label="${kind}">${rows.filter(r=>r.kind===kind).map(r=>`<option value="${E(r.id)}">${E(r.kind==='Direct school'&&schoolKey(r.name)!==schoolKey(r.school)?r.school+' · '+r.name:r.name)}${r.url?'':' · Link needed'}</option>`).join('')}</optgroup>`).join('');
}
export function handoffMarkup(s,school){
 return `<section class="panel" data-handoff><h3>Application submission</h3><label>Submission platform<select name="submissionRoute">${routeOptions(s,school)}</select></label><p data-destination role="status">Select the school or partner handling this application.</p><button type="button" data-use-school hidden>Use this school on the application</button><label data-link-field hidden>School application URL<input type="url" data-manual-link placeholder="https://"></label><button type="button" data-launch hidden>Start submission</button><div data-portal></div><div data-work-actions hidden><button type="button" data-event="progress">Record progress</button> <button type="button" data-event="blocked">Report portal unavailable</button></div></section>`;
}
export function bindHandoff(form,s,recordWork,mountPortal=(frame,url)=>{frame.src=url;}){
 const select=form.elements.submissionRoute,school=form.elements.school,launch=form.querySelector('[data-launch]'),confirm=form.querySelector('[data-submit-case]');
 if(!select||!launch||!confirm)return;
 const panel=form.querySelector('[data-portal]'),actions=form.querySelector('[data-work-actions]'),status=form.querySelector('[data-destination]');
 const savedSchool=form.grynInitial?.record?.school??school.value,options=platformList(s),useSchool=form.querySelector('[data-use-school]');
 if(!options.some(r=>r.kind==='Direct school'&&schoolKey(r.school)===schoolKey(savedSchool)))options.push({id:'catalogue-school:'+schoolKey(savedSchool),name:savedSchool,school:savedSchool,kind:'Direct school'});
 const link=form.querySelector('[data-manual-link]'),linkField=form.querySelector('[data-link-field]');
 const selected=()=>options.find(r=>r.id===select.value);
 let generation=0,busy=false;
 function update(){
  generation++;confirm.hidden=true;actions.hidden=true;panel.replaceChildren();delete form.openedSubmissionRoute;
  const route=selected(),direct=route?.kind==='Direct school';
  const different=direct&&schoolKey(school.value)!==schoolKey(route.school);
  const unsaved=schoolKey(school.value)!==schoolKey(savedSchool);
  useSchool.hidden=!different;
  confirm.hidden=!route||different;
  confirm.textContent='Record submission made outside CRM';
  linkField.hidden=!route||!!route.url||different;link.value='';
  launch.hidden=!route||different||unsaved;
  if(!route){status.textContent='Select the school or partner handling this application.';return;}
  const details=[route.name];
  if(different)details.push('This application currently lists '+(school.value||'no school')+'.');
  else if(unsaved)details.push('Save changes and reopen the application to submit for this school.');
  if(!route.url)details.push('Enter the school portal URL to start here, or record a completed submission below.');
  else details.push(new URL(route.url).hostname);
  status.textContent=details.join(' · ');
 }
 async function perform(event){
  if(busy)return;
  const route=selected();
  if(!route||schoolKey(school.value)!==schoolKey(savedSchool))return;
  let url;
  try{url=safeLink(route.url||link.value.trim());}catch{status.textContent='Enter a public HTTPS application link without login or student details.';return;}
  const version=generation;
  if(event==='start'&&blocksEmbedding(url))event='blocked';
  busy=true;launch.disabled=true;for(const b of actions.children)b.disabled=true;
  try{
   const saved=await recordWork(event,route,route.url?'':url);
   if(saved&&version===generation&&!route.url){Object.assign(route,saved);select.selectedOptions[0].value=saved.id;linkField.hidden=true;}
   if(version!==generation||!form.isConnected)return;
   if(event==='blocked'){
    update();status.textContent='Portal unavailable inside the CRM. Your attempt was recorded. The application remains pending.';return;
   }
   if(event==='progress'){status.textContent='Progress recorded under your staff account.';return;}
   const frame=document.createElement('iframe');frame.title=route.name+' application portal';
   frame.setAttribute('sandbox',route.staffProvided?'allow-forms allow-scripts allow-downloads':'allow-forms allow-scripts allow-same-origin allow-downloads');frame.referrerPolicy='no-referrer';
   frame.style.cssText='display:block;width:100%;height:65vh;border:1px solid currentColor;border-radius:8px';
   mountPortal(frame,url);
   const outside=document.createElement('a');outside.href=url;outside.target='_blank';outside.rel='noopener noreferrer';outside.textContent='Open school portal in a new tab';
   outside.onclick=()=>{delete form.openedSubmissionRoute;confirm.textContent='Record submission made outside CRM';};
   panel.replaceChildren(outside,frame);actions.hidden=false;launch.hidden=true;
   form.openedSubmissionRoute=route.id;confirm.hidden=false;confirm.textContent='Confirm submitted in portal';
   status.textContent='Attempt recorded. Confirm only after the provider accepts the application. If sign-in or the form fails to load, report the portal unavailable.';
  }catch(error){status.textContent=error.message;}
  finally{busy=false;launch.disabled=false;for(const b of actions.children)b.disabled=false;}
 }
 useSchool.onclick=()=>{const route=selected();if(route?.kind==='Direct school'){school.value=route.school;school.dispatchEvent(new Event('input',{bubbles:true}));school.dispatchEvent(new Event('change',{bubbles:true}));}};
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
