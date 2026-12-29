import {directApplication} from './workflow-policy.mjs';
import {PROGRAMS, missingDocuments} from './application-rules.mjs';
import {approvalCurrent, complianceRequired} from './workflow-policy.mjs';
import {E} from './visual-charts.mjs';

export function reviewFindings(app) {
  const findings = [];
  if (!PROGRAMS.includes(app.program)) findings.push('Select the programme level.');
  else if (app.program === 'Top-Up' && !['HND', 'Third-class BSc'].includes(app.topUpQualification)) findings.push('Select the Top-Up qualification route.');
  else {
    for (const category of missingDocuments(app)) findings.push('Missing document: ' + category);
  }
  if (!['Yes', 'No'].includes(app.englishRequired)) findings.push('Confirm the English-language requirement.');
  if (!app.refusalDeclaration || !['Yes', 'No'].includes(app.refusalHistory) || (app.refusalHistory === 'Yes' && !String(app.refusalDetails || '').trim())) findings.push('Complete the visa refusal declaration.');
  if (!app.manualRank) findings.push('Record a staff assessment.');
  if (['Amber', 'Red'].includes(app.manualRank)) findings.push(app.manualNotes || 'Review the concerns recorded in the staff assessment.');
  return findings;
}

export function pendingReviewApps(state, visibleApps) {
  if (!complianceRequired(state)) return [];
  const leads = new Map(state.leads.map(lead => [lead.id, lead]));
  return visibleApps.filter(app => !directApplication(state,app) && !leads.get(app.leadId)?.historical && !app.testRecord && !app.archived && !app.historical && !String(app.id).startsWith('hist26-') && !app.submittedAt && !app.visaId && app.status === 'In review' && !approvalCurrent(state, app));
}
function sharedRows(state) {
  return complianceRequired(state) && Array.isArray(state.sharedCompliance) ? state.sharedCompliance : [];
}

export function reviewCount(state,visibleApps){
  return Array.isArray(state.complianceQueue)?state.complianceQueue.filter(r=>r.status==='Awaiting review').length:pendingReviewApps(state,visibleApps).length + sharedRows(state).length;
}

function sharedMarkup(items){
  if (!items.length) return '';
  const rows=items.map(item=>{
    const date=item.received?new Date(item.received).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'}):'';
    return `<li class="panel"><strong>${E(item.reference || 'Application')} · ${E(item.student || 'Student')}</strong>
      <p>${E([item.course,item.school].filter(Boolean).join(' · '))}</p>
      <small>${item.visa?'Visa documents · ':''}${item.requested?'Review requested':'Awaiting checks'}${date?' · '+E(date):''} · Officer: ${E(item.officer || 'Unassigned')}</small>${item.id?'<p><button type="button" class="secondary smallbtn" data-act="sharedReview" data-id="'+E(item.id)+'">Review and decide</button></p>':''}</li>`;
  });
  return `<section aria-label="Other teams"><h3>Other teams · ${items.length}</h3>
    <p>Authorised compliance reviewers can check documents and approve or return outstanding cases across teams.</p>
    <ul>${rows.join('')}</ul></section>`;
}

export function reviewQueue(state, visibleApps, expanded=false) {
  if (!complianceRequired(state)) return '';
  if(Array.isArray(state.complianceQueue))return complianceCentre(state.complianceQueue,visibleApps);
  const leads = new Map(state.leads.map(lead => [lead.id, lead]));
  const rows = [];
  for (const app of pendingReviewApps(state, visibleApps)) {
    const findings = reviewFindings(app);
    if (app.complianceApproval?.status === 'Returned for correction') findings.unshift('Reviewer requested: ' + app.complianceApproval.note);
    const lead = leads.get(app.leadId);
    const officer=state.staff.find(u=>u.id===(lead?.admissionId||lead?.staffId));
    rows.push(`<li class="panel"><strong>${E(officer?.name||'Unassigned')}</strong> · <button type="button" class="linkbtn" data-act="previewCaseDoc" data-id="${E(app.id)}">${E(lead?.name || 'Student name unavailable')}</button> · ${E(app.school || lead?.school || 'Institution pending')} · ${E(app.course || lead?.course || 'Course pending')}<br>${findings.length?'<ul>'+findings.map(f=>'<li>'+E(f)+'</li>').join('')+'</ul>':'Documents and assessment recorded. Compliance review pending.'} <button type="button" class="secondary smallbtn" data-act="reviewCase" data-id="${E(app.id)}">Review and decide</button> <button type="button" data-act="coridrReview" data-id="${E(app.id)}">Coridr review</button><button type="button" data-act="previewCaseDoc" data-id="${E(app.id)}">Preview student documents</button><details><summary>Download originals</summary>${[...(lead?.caseDocuments||[]),...(app.documents||[])].map(d=>'<p><button type="button" data-act="doc" data-id="'+E(d.id)+'">'+E(d.name)+'</button></p>').join('')}</details></li>`);
  }
  const shared=sharedRows(state);
  return `<details class="panel" ${expanded?'open':''}><summary>Pre-submission quality review · ${rows.length+shared.length}</summary><p><span role="status" data-queue-feedback></span> Current in-review applications with outstanding checks or pending compliance approval.</p>${rows.length ? '<ul>'+rows.join('')+'</ul>' : shared.length ? '' : '<p>No applications currently need these checks.</p>'}${sharedMarkup(shared)}</details>`;
}


const statusNames=['Awaiting review','Returned for correction','Approved'];
const kinds=[['all','All cases'],['applications','Applications'],['visa','Visa documents']];
let queueKind='all',queueStatus='Awaiting review',queueSearch='';
const searchText=r=>[r.reference,r.student,r.school,r.course,r.officer,r.reviewer].filter(Boolean).join(' ').toLocaleLowerCase();
const match=(r,kind,status,search)=>(kind==='all'||(kind==='visa')===!!r.visa)&&(status==='all'||status===r.status)&&searchText(r).includes(search.trim().toLocaleLowerCase());
export function filterComplianceQueue(rows,{kind='all',status='all',search=''}={}){return rows.filter(r=>match(r,kind,status,search));}
const queueDate=value=>value?new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'}):'Not recorded';
const styles=`<style>
[data-compliance-centre]{display:grid;gap:18px;min-width:0}
[data-compliance-centre] .cc-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
[data-compliance-centre] .cc-stat{display:flex;align-items:flex-start;flex-direction:column;gap:8px;min-height:92px;padding:14px 16px;border:1px solid var(--line,#9583a755);border-radius:12px;background:transparent;text-align:left;color:inherit;box-shadow:none}
[data-compliance-centre] .cc-stat[aria-pressed="true"]{border-color:#9b73ca;box-shadow:inset 0 0 0 1px #9b73ca}
[data-compliance-centre] .cc-stat strong{font-size:26px;line-height:1;font-variant-numeric:tabular-nums}
[data-compliance-centre] .cc-stat span{font-size:13px;line-height:1.35}
[data-compliance-centre] .cc-tabs{display:flex;flex-wrap:wrap;gap:8px}
[data-compliance-centre] .cc-tabs button{border:1px solid var(--line,#9583a755);background:transparent;color:inherit;padding:10px 14px;border-radius:9px}
[data-compliance-centre] .cc-tabs button[aria-pressed="true"]{background:#7951a7;color:white;border-color:#7951a7}
[data-compliance-centre] .cc-filters{display:grid;grid-template-columns:minmax(0,2fr) minmax(170px,1fr);gap:12px;align-items:end}
[data-compliance-centre] .cc-filters label{display:grid;gap:5px;font-size:12px;margin:0}
[data-compliance-centre] .cc-filters input,[data-compliance-centre] .cc-filters select{width:100%;min-width:0;margin:0}
[data-compliance-centre] .cc-list{display:grid;gap:10px}
[data-compliance-centre] .cc-case{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(135px,1fr) minmax(125px,0.8fr) auto;gap:14px;align-items:start;margin:0;padding:16px;border:1px solid var(--line,#9583a755);border-radius:12px;min-width:0}
[data-compliance-centre] [hidden]{display:none!important}
[data-compliance-centre] .cc-case strong{font-size:14px;display:block;overflow-wrap:anywhere}
[data-compliance-centre] .cc-case p{margin:5px 0 0;overflow-wrap:anywhere;line-height:1.5}
[data-compliance-centre] .cc-case small{display:block;opacity:.8;margin-top:4px;line-height:1.4}
[data-compliance-centre] .cc-status{display:inline-block;font-weight:600;font-size:12px;padding:5px 8px;border-radius:7px;max-width:100%}
[data-compliance-centre] .cc-status-awaiting{background:#f6e6c5;color:#7b4d00}
[data-compliance-centre] .cc-status-returned{background:#ffdddd;color:#963547}
[data-compliance-centre] .cc-status-approved{background:#d9f4e6;color:#185f43}
[data-compliance-centre] .cc-case-action{display:grid;gap:6px;min-width:0}
[data-compliance-centre] .cc-case-action button{white-space:normal}
[data-compliance-centre] .cc-empty{border:1px dashed var(--line,#9583a755);border-radius:12px;padding:20px;text-align:center;margin:0}
@media(max-width:950px){[data-compliance-centre] .cc-case{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media(max-width:620px){[data-compliance-centre] .cc-stats{gap:6px}[data-compliance-centre] .cc-stat{min-height:76px;padding:10px 8px}[data-compliance-centre] .cc-stat strong{font-size:22px}[data-compliance-centre] .cc-stat span{font-size:11px}[data-compliance-centre] .cc-filters{grid-template-columns:1fr}[data-compliance-centre] .cc-case{grid-template-columns:1fr;gap:9px;padding:12px}[data-compliance-centre] .cc-case-action button{width:100%}[data-compliance-centre] .cc-tabs button{padding:8px 10px}}
</style>`;
export function complianceCentre(rows,visibleApps=[]){
 const localApps=new Set(visibleApps.map(a=>a.id));
 const totals=Object.fromEntries(statusNames.map(status=>[status,rows.filter(r=>r.status===status).length]));
 const filtered=filterComplianceQueue(rows,{kind:queueKind,status:queueStatus,search:queueSearch});
 return styles+`<section data-compliance-centre aria-label="Compliance review centre">
 <div class="cc-heading"><h2>Compliance review centre</h2><p>Review application and visa documents. Returned cases wait for the assigned officer's corrections.</p></div>
 <div class="cc-stats" aria-label="Review status">${statusNames.map(status=>`<button type="button" class="cc-stat" data-cc-status="${E(status)}" aria-pressed="${queueStatus===status}"><strong>${totals[status]}</strong><span>${E(status)}</span></button>`).join('')}</div>
 <div class="cc-tabs" role="group" aria-label="Review type">${kinds.map(([kind,label])=>`<button type="button" data-cc-kind="${kind}" aria-pressed="${queueKind===kind}">${label} · ${rows.filter(r=>kind==='all'||(kind==='visa')===!!r.visa).length}</button>`).join('')}</div>
 <div class="cc-filters"><label>Search cases<input type="search" data-cc-search placeholder="Student, reference, school or officer" value="${E(queueSearch)}"></label><label>Status<select data-cc-select><option value="all" ${queueStatus==='all'?'selected':''}>All statuses</option>${statusNames.map(status=>`<option ${queueStatus===status?'selected':''}>${E(status)}</option>`).join('')}</select></label></div>
 <div><span role="status" data-cc-count>${filtered.length} of ${rows.length} cases</span><span role="status" data-queue-feedback aria-live="polite"></span></div>
 <div class="cc-list">${rows.map(r=>{
 const local=!r.visa&&localApps.has(r.id);
 const statusClass=r.status==='Approved'?'approved':r.status==='Returned for correction'?'returned':'awaiting';
 return `<article class="cc-case" data-cc-case data-cc-type="${r.visa?'visa':'applications'}" data-cc-state="${E(r.status)}" data-cc-text="${E(searchText(r))}" ${match(r,queueKind,queueStatus,queueSearch)?'':'hidden'}>
 <div><strong>${E(r.student||'Student')}</strong><small>${E(r.reference||'Reference pending')} · ${r.visa?'Visa documents':'Application'}</small><p>${E([r.school,r.course].filter(Boolean).join(' · '))}</p>${r.correction?`<small><strong>Correction requested</strong> ${E(r.correction)}</small>`:''}</div>
 <div><small>Assigned officer</small><p>${E(r.officer||'Unassigned')}</p>${r.reviewer?`<small>Last reviewer · ${E(r.reviewer)}</small>`:''}<small>${queueDate(r.received)}</small></div>
 <div><span class="cc-status cc-status-${statusClass}">${E(r.status)}</span><small>${Number(r.documents)||0} supporting document${r.documents===1?'':'s'}</small></div>
 <div class="cc-case-action">${r.canReview?`<button type="button" class="primary" data-act="${local?'reviewCase':'sharedReview'}" data-id="${E(r.id)}">${r.status==='Approved'?'Review decision':'Review and decide'}</button>${local?`<button type="button" class="secondary" data-act="coridrReview" data-id="${E(r.id)}">Coridr review</button>`:''}`:`<small>${r.status==='Returned for correction'?'Waiting for corrections':r.status==='Approved'?'Decision recorded':E(r.blocked||'Waiting for an independent reviewer')}</small>`}</div>
 </article>`;
 }).join('')}</div>
 <p class="cc-empty" data-cc-empty ${filtered.length?'hidden':''}>No cases match these filters.</p></section>`;
}
export function installComplianceCentre(){
 const update=root=>{
  let count=0;const search=queueSearch.trim().toLocaleLowerCase();
  for(const row of root.querySelectorAll('[data-cc-case]')){
   row.hidden=!( (queueKind==='all'||row.dataset.ccType===queueKind)&&(queueStatus==='all'||row.dataset.ccState===queueStatus)&&row.dataset.ccText.includes(search));
   if(!row.hidden)count++;
  }
  root.querySelector('[data-cc-count]').textContent=count+' of '+root.querySelectorAll('[data-cc-case]').length+' cases';
  root.querySelector('[data-cc-empty]').hidden=!!count;
  for(const el of root.querySelectorAll('[data-cc-status]'))el.setAttribute('aria-pressed',String(el.dataset.ccStatus===queueStatus));
  for(const el of root.querySelectorAll('[data-cc-kind]'))el.setAttribute('aria-pressed',String(el.dataset.ccKind===queueKind));
  root.querySelector('[data-cc-select]').value=queueStatus;
 };
 document.addEventListener('click',event=>{
  const el=event.target.closest('[data-cc-status],[data-cc-kind]'),root=el?.closest('[data-compliance-centre]');
  if(!root)return;
  if(el.dataset.ccStatus)queueStatus=el.dataset.ccStatus;
  if(el.dataset.ccKind)queueKind=el.dataset.ccKind;
  update(root);
 });
 document.addEventListener('input',event=>{
  const el=event.target,root=el.closest('[data-compliance-centre]');
  if(root&&el.matches('[data-cc-search]')){queueSearch=el.value;update(root);}
 });
 document.addEventListener('change',event=>{
  const el=event.target,root=el.closest('[data-compliance-centre]');
  if(root&&el.matches('[data-cc-select]')){queueStatus=el.value;update(root);}
 });
}

// The existing portal imports this module once. No global portal replacement is needed.
if(typeof document!=='undefined')installComplianceCentre();
