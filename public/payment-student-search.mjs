import {paymentSection} from './payment-records.mjs?v=payments1231';
// Search only the records the authenticated portal has already been authorised to view.
// Word-order-independent matching supports partial names and application references.
const normal=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function matchesStudentQuery(query,...values){
 const terms=normal(query).split(/\s+/).filter(Boolean),haystack=normal(values.filter(v=>v!=null).join(' '));
 return terms.every(term=>haystack.includes(term));
}
export function paymentApplicationOptions(applications,leads,allowed=()=>true,leadId=''){
 const students=new Map(leads.map(l=>[l.id,l]));
 return applications.flatMap(a=>{
  const l=students.get(a.leadId);
  if(!l||leadId&&l.id!==leadId||!allowed(l,a))return [];
  return [{id:a.id,student:l.name||'Student',school:a.school||l.school||'',course:a.course||l.course||'',reference:a.applicationReference||'',leadId:l.id}];
 }).sort((a,b)=>a.student.localeCompare(b.student)||a.school.localeCompare(b.school)||a.reference.localeCompare(b.reference));
}
export function findPaymentApplications(options,query){
 return options.filter(a=>matchesStudentQuery(query,a.student,a.school,a.course,a.reference));
}
export function filterPaymentRecords(payments,applications,leads,query='',purpose='',section=''){
 const lMap=new Map(leads.map(l=>[l.id,l])),aMap=new Map(applications.map(a=>[a.id,a]));
 return payments.filter(p=>{
  const a=aMap.get(p.appId),l=a&&lMap.get(a.leadId);if(!a||!l)return false;
  return (!section||paymentSection(p)===section)&&(!purpose||p.type===purpose)&&matchesStudentQuery(query,l.name,a.school||l.school,a.course||l.course,a.applicationReference,p.reference);
 });
}
// One explicit selection is shared by the text field, dropdown and submitted form.
const labelFor=a=>[a.student,a.reference,a.school,a.course].filter(Boolean).join(' · ');
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createPaymentPicker(options,initialId=''){
 const byId=new Map(options.map(a=>[a.id,a]));let selected=byId.get(initialId),query='';
 return {
  get selectedId(){return selected?.id||'';},
  get value(){return selected?labelFor(selected):query;},
  get results(){return findPaymentApplications(options,selected?'':query);},
  search(value){selected=undefined;query=String(value??'');},
  select(id){const option=byId.get(id);if(!option)return false;selected=option;query='';return true;},
  restore(id){selected=byId.get(id);query='';}
 };
}
// The hidden native select keeps the existing ID-based FormData and form-draft
// contract. Its choices are present before the CRM restores a saved draft.
export function renderPaymentStudentPicker(options){
 return `<div class="field payment-picker" data-payment-picker>
  <label for="payment-student-query">Student application *</label>
  <div class="payment-picker-control"><input id="payment-student-query" data-payment-student-search type="text" role="combobox" aria-autocomplete="list" aria-controls="payment-student-options" aria-expanded="false" aria-describedby="payment-student-results" autocomplete="off" required placeholder="Select or search for a student"><button type="button" class="payment-picker-toggle" data-payment-picker-toggle aria-label="Show student applications" aria-controls="payment-student-options" aria-expanded="false" tabindex="-1">▾</button></div>
  <select id="f-appId" name="appId" hidden aria-hidden="true" tabindex="-1"><option value="">Select a student application</option>${options.map(a=>`<option value="${html(a.id)}">${html(labelFor(a))}</option>`).join('')}</select>
  <div id="payment-student-options" class="payment-picker-list" role="listbox" aria-label="Student applications" hidden></div>
  <p id="payment-student-results" class="hint" data-payment-student-results aria-live="polite">Choose a student from the list or type to search.</p>
 </div>`;
}
const mounted=new WeakMap();
export function restorePaymentStudentPicker(form){mounted.get(form)?.();}
export function mountPaymentStudentSearch(root,options){
 const picker=root.querySelector('[data-payment-picker]'),input=picker?.querySelector('[data-payment-student-search]'),select=picker?.querySelector('select[name="appId"]'),toggle=picker?.querySelector('[data-payment-picker-toggle]'),list=picker?.querySelector('[role="listbox"]'),feedback=picker?.querySelector('[data-payment-student-results]');
 if(!input||!select||!toggle||!list||!feedback)return;
 const form=select.form,model=createPaymentPicker(options,select.value);
 let results=[],active=-1,open=false;
 const validity=()=>input.setCustomValidity(model.selectedId?'':'Choose a student application from the dropdown.');
 function writeSelection(){
  const changed=select.value!==model.selectedId;select.value=model.selectedId;validity();
  if(model.selectedId)input.removeAttribute('aria-invalid');
  if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function describe(){feedback.textContent=model.selectedId?'Selected: '+model.value:'Choose a student from the list or type to search.';}
 function close(){
  open=false;list.hidden=true;input.setAttribute('aria-expanded','false');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Show student applications');input.removeAttribute('aria-activedescendant');active=-1;describe();
 }
 function render(){
  results=model.results;active=-1;input.removeAttribute('aria-activedescendant');const fragment=document.createDocumentFragment();
  for(const [index,a] of results.entries()){
   const el=document.createElement('div');el.className='payment-picker-option';el.id='payment-student-option-'+index;el.setAttribute('role','option');el.setAttribute('aria-selected',String(a.id===model.selectedId));el.dataset.index=String(index);
   const title=document.createElement('strong');title.textContent=a.student;
   const details=document.createElement('small');details.textContent=[a.reference,a.school,a.course].filter(Boolean).join(' · ');
   el.append(title,details);fragment.append(el);
  }
  if(!results.length){const empty=document.createElement('div');empty.className='payment-picker-empty';empty.textContent='No matching student applications.';fragment.append(empty);}
  list.replaceChildren(fragment);list.scrollTop=0;
  feedback.textContent=(model.selectedId||!input.value?results.length+' available application':results.length+' matching application')+(results.length===1?'':'s')+(results.length?' · Select the correct student.':' · Try another name or reference.');
 }
 function show(){
  if(open)return;open=true;list.hidden=false;input.setAttribute('aria-expanded','true');toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Hide student applications');render();
 }
 function highlight(index){
  if(!results.length)return;list.children[active]?.removeAttribute('data-active');active=(index+results.length)%results.length;
  const el=list.children[active];el.dataset.active='';input.setAttribute('aria-activedescendant',el.id);el.scrollIntoView({block:'nearest'});
 }
 function choose(id){
  if(!model.select(id))return;input.value=model.value;writeSelection();close();
 }
 const sync=()=>{model.restore(select.value);input.value=model.value;writeSelection();close();};
 if(form){mounted.set(form,sync);form.addEventListener('reset',()=>queueMicrotask(sync));form.addEventListener('pointerdown',e=>{if(open&&!picker.contains(e.target))close();});}
 input.addEventListener('focus',()=>{show();if(model.selectedId)input.select();});
 input.addEventListener('click',()=>{if(!open){show();if(model.selectedId)input.select();}});
 input.addEventListener('input',()=>{model.search(input.value);writeSelection();if(!open)show();else render();});
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();show();highlight(active<0?(e.key==='ArrowDown'?0:results.length-1):active+(e.key==='ArrowDown'?1:-1));}
  else if(e.key==='Enter'&&open){e.preventDefault();if(active>=0)choose(results[active].id);}
  else if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();}
  else if(e.key==='Tab')close();
 });
 toggle.addEventListener('mousedown',e=>e.preventDefault());toggle.addEventListener('click',()=>open?close():show());
 list.addEventListener('mousedown',e=>{if(e.target.closest('[role="option"]'))e.preventDefault();});
 list.addEventListener('click',e=>{const el=e.target.closest('[role="option"]');if(el&&list.contains(el))choose(results[Number(el.dataset.index)]?.id);});
 picker.addEventListener('focusout',e=>{if(e.relatedTarget&&!picker.contains(e.relatedTarget))close();});
 sync();
}
