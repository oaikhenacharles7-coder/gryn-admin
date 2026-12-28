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
export function filterPaymentRecords(payments,applications,leads,query='',purpose=''){
 const lMap=new Map(leads.map(l=>[l.id,l])),aMap=new Map(applications.map(a=>[a.id,a]));
 return payments.filter(p=>{
  const a=aMap.get(p.appId),l=a&&lMap.get(a.leadId);if(!a||!l)return false;
  return (!purpose||p.type===purpose)&&matchesStudentQuery(query,l.name,a.school||l.school,a.course||l.course,a.applicationReference,p.reference);
 });
}
export function mountPaymentStudentSearch(root,options){
 const input=root.querySelector('[data-payment-student-search]'),select=root.querySelector('select[name="appId"]'),feedback=root.querySelector('[data-payment-student-results]');
 if(!input||!select||!feedback)return;
 function render(){
  const chosen=select.value,results=findPaymentApplications(options,input.value);
  const blank=document.createElement('option');blank.value='';blank.textContent=results.length?'Select a student application…':'No matching application';
  select.replaceChildren(blank,...results.map(a=>{const option=document.createElement('option');option.value=a.id;option.textContent=[a.student,a.reference,a.school,a.course].filter(Boolean).join(' · ');return option;}));
  select.value=results.some(a=>a.id===chosen)?chosen:'';
  feedback.textContent=results.length+' matching application'+(results.length===1?'':'s')+(results.length?' · Select the correct application below.':' · Try another student name or reference.');
 }
 input.addEventListener('input',render);render();
}
