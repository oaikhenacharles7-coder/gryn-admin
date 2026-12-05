import {choices,directory,safeLink} from './submission-routes.mjs';
const E=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function routeOptions(s,school){
 const rows=choices(s,school);
 return '<option value="">Select a platform</option>'+['Direct school','Partner platform'].map(kind=>`<optgroup label="${kind}">${rows.filter(r=>r.kind===kind).map(r=>`<option value="${E(r.id)}">${E(r.name)}</option>`).join('')}</optgroup>`).join('');
}
export function handoffMarkup(s,school){
 return `<section class="panel" data-handoff><h3>External submission</h3><label>Submission platform<select name="submissionRoute">${routeOptions(s,school)}</select></label><p data-destination>Select the school or partner handling this application.</p><a class="secondary smallbtn" data-launch hidden target="_blank" rel="noopener noreferrer">Submit application ↗</a><p class="hint">Complete the application in the portal, then return here to confirm submission. If the direct school is missing, ask Admin to add its link.</p></section>`;
}
export function bindHandoff(form,s,check){
 const select=form.elements.submissionRoute,school=form.elements.school,launch=form.querySelector('[data-launch]'),confirm=form.querySelector('[data-submit-case]');
 if(!select||!launch)return;
 let previousSchool=school.value;
 function update(){
  confirm.hidden=true;delete form.openedSubmissionRoute;
  if(previousSchool!==school.value){previousSchool=school.value;select.innerHTML=routeOptions(s,school.value);}
  const r=choices(s,school.value).find(r=>r.id===select.value);
  launch.hidden=!r;launch.removeAttribute('href');if(r)launch.href=safeLink(r.url);
  form.querySelector('[data-destination]').textContent=r?r.kind+' · '+new URL(r.url).hostname:'Select the school or partner handling this application.';
 }
 select.onchange=update;school.addEventListener('input',update);school.addEventListener('change',update);
 launch.onclick=e=>{try{check();form.openedSubmissionRoute=select.value;confirm.hidden=false;}catch(err){e.preventDefault();form.querySelector('[data-destination]').textContent=err.message;}};
 update();
}
export function adminList(s){
 return '<p>Maintain direct school links and partner platform entry points.</p><button type="button" data-act="editRoute">Add submission link</button>'+directory(s).map(r=>`<p><strong>${E(r.name)}</strong> · ${E(r.kind)} · ${E(new URL(r.url).hostname)} <button type="button" data-act="editRoute" data-id="${E(r.id)}">Edit link</button></p>`).join('');
}
export function adminFields(r={}){
 return `<input type="hidden" name="revision" value="${Number(r.revision)||0}"><label>Route type<select name="kind">${['Direct school','Partner platform'].map(v=>`<option ${v===r.kind?'selected':''}>${v}</option>`).join('')}</select></label><label>Platform name<input required maxlength="150" name="name" value="${E(r.name)}"></label><label>School name as shown in the application (direct routes)<input name="school" maxlength="200" value="${E(r.school)}"></label><label>Application form or portal URL<input name="url" type="url" required value="${E(r.url)}"></label><small>Use a stable HTTPS link. Leave passwords and applicant-specific links out of this directory.</small>`;
}
