import {applicationReference,studentIdLabel} from './application-identifiers.mjs';
import {admissionOfficer,admissionLabel} from './workflow-policy.mjs';
import {followupState} from './followup-state.mjs';
import {casePanel} from './case-workspace.mjs';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function studentProfile(s,id,allowed,initialTab='overview'){const l=s.leads.find(x=>x.id===id);if(!l)throw Error('This student is not available in your authorised records.');const {overdue,reason}=followupState(s.applications);const apps=s.applications.filter(a=>a.leadId===id),ids=new Set(apps.map(a=>a.id)),team=[...new Set([l.staffId,admissionOfficer(s,l)?.id,l.relationshipId].filter(Boolean))].map(id=>s.staff.find(u=>u.id===id)?.name||'Assigned team member');const card=(label,value)=>`<div><small>${E(label)}</small><p>${E(value||'Not recorded')}</p></div>`,button=(text,act,id)=>`<button type="button" class="secondary smallbtn" data-act="${act}" data-id="${E(id)}">${text}</button>`;const documents=[...new Map([...(l.caseDocuments||[]),...apps.flatMap(a=>a.documents||[])].map(d=>[d.id,d])).values()];const overview=`<div class="detailgrid">${card('Student reference',l.id)}${card('Email',l.email)}${card('Phone',l.phone)}${card('Team',team.join(' · '))}${card('Admissions processing',admissionLabel(s,l))}${card('Nationality',l.nationality)}${card('Source',l.source)}</div><h3>Application journeys</h3><div class="journey-line">${apps.map(a=>`<article><strong>${E(a.school||l.school||'School to confirm')}</strong><p>${E(a.course||l.course)} · ${E(a.country||l.country)}</p><small>Application ID · ${E(applicationReference(a))}</small><small>Student ID · ${E(studentIdLabel(a))}</small><small>${E(a.status)} · ${E([a.intake||l.intake,a.intakeYear||l.intakeYear].filter(Boolean).join(' '))}</small><p>${button('Open application','app',a.id)}</p></article>`).join('')||'<p>No linked application yet.</p>'}</div>`;
const applications=(allowed.includes('applications')?`<p>${button('Add or assign applications','manageStudentApplications',id)}</p>`:'')+apps.map(a=>`<section class="panel"><h3>${E(a.school||l.school)}</h3><p>${E(a.course||l.course)} · ${E(a.program||l.program)} · ${E(a.status)}</p><p>${button('Open application','app',a.id)}</p><div class="detailgrid">${card('Application ID',applicationReference(a))}${card('University student ID',studentIdLabel(a))}${card('Next action',a.applicationNotes)}${card('Follow-up',l.caseFollowups?.some(f=>f.appId===a.id&&overdue(f))?'Overdue':reason(a.id)||'No overdue follow-up recorded')}${card('Created',(a.proceededAt||a.createdAt)?new Date(a.proceededAt||a.createdAt).toLocaleString('en-GB'):'')}${card('Updated',a.updatedAt?new Date(a.updatedAt).toLocaleString('en-GB'):'')}${card('Intake',[a.intake,a.intakeYear].filter(Boolean).join(' '))}</div></section>`).join('')||'<p>No application recorded.</p>';
const docs=documents.map(d=>`<div class="docrow"><span><strong>${E(d.name)}</strong><small>${E(d.category||'Other')}${d.internal?' · Internal':''}</small></span>${button('Open document','doc',d.id)}</div>`).join('')||'<p>No documents recorded.</p>';
const payments=allowed.includes('payments')?s.payments.filter(p=>ids.has(p.appId)).map(p=>`<section class="panel"><strong>${E(p.purpose||'Payment')}</strong><p>${E(p.currency)} ${E(p.amount)} · ${E(p.status||'Recorded')}</p>${button('Open payment / receipts','payment',p.id)}</section>`).join('')||'<p>No accessible payment entries. Missing balances are not estimated.</p>':'<p>Your role does not have Payment menu access.</p>';
const visas=allowed.includes('visa')?s.visas.filter(v=>ids.has(v.appId)).map(v=>`<section class="panel"><strong>${E(v.type||'Visa application')}</strong><p>${E(v.status)}</p>${button('Open visa','visa',v.id)}</section>`).join('')||'':'<p>Your role does not have Visa menu access.</p>';
const logs=s.audit.filter(a=>[id,...ids].includes(a.recordId||a.entityId||a.targetId)).slice(0,50);const history=logs.map(a=>`<article class="issueitem"><strong>${E(a.action)}</strong><small>${E(a.at)}</small></article>`).join('')||'';
const tabs=[['overview','Overview',overview],['personal','Personal information',`<div class="detailgrid">${card('Name',l.name)}${card('Email',l.email)}${card('Phone',l.phone)}${card('Date of birth',l.dateOfBirth)}${card('Passport number',l.passportNumber)}${card('Visa refusal',l.refusalHistory)}${card('Travelling with dependants',l.dependentStatus)}${card('Nationality',l.nationality)}${card('Intended destination',l.country)}${card('Programme level',l.program)}</div>${button('Personal details and assignment','lead',id)}`],['applications','Applications',applications],['documents','Documents',docs+'<button type="button" data-library-tab>Upload extra documents</button>'+`<p>${button('Open application documents','studentApplications',id)}</p>`],['payments','Payments',payments+(allowed.includes('payments')&&apps.length?button('Record payment / upload receipt','newPayment',id):'')],['visa','CAS and visa',visas+apps.filter(a=>!a.visaId).map(a=>button('Update CAS status · '+(a.school||l.school),'app',a.id)).join('')],['communications','Communications',casePanel(l.id)],['compliance','Preparation and compliance',`${apps.map(a=>`<section class="panel"><h3>${E(a.school)}</h3><div class="detailgrid">${card('Visa refusal declaration',a.refusalHistory)}${card('Document note',a.incompleteDocumentsNote)}${card('Programme',a.program)}</div>${button('Review application','app',a.id)} ${button('Credibility interview summary','credibility',a.id)}</section>`).join('')}<p><a href="/charlin.html">Open GII Bot: existing preparation and interview tools</a></p>`],['history','Activity history',history]];
const photo=s.profiles?.find(p=>p.actor===(l.studentAccountId||l.userId))?.photo;const avatar=photo&&/^image\/(jpeg|png)$/.test(photo.type)?`<img src="/api/gryn/files/${encodeURIComponent(photo.id)}" alt="Student profile picture">`:E(l.name?.split(' ').map(x=>x[0]).slice(0,2).join('')||'GI');return `<div class="student-360"><div class="student-banner"><span class="student-initials">${avatar}</span><div><h3>${E(l.name)}</h3><p>${E([l.email,l.phone].filter(Boolean).join(' · '))}</p><p>${E(team.join(' · '))}</p></div></div><div class="student-tabs" role="tablist" aria-label="Student profile">${tabs.map(([key,label],i)=>`<button type="button" role="tab" id="student-tab-${key}" aria-controls="student-panel-${key}" aria-selected="${key===initialTab}" tabindex="${key===initialTab?0:-1}" data-student-tab="${key}">${label}</button>`).join('')}</div>${tabs.map(([key,label,body],i)=>`<section role="tabpanel" id="student-panel-${key}" aria-labelledby="student-tab-${key}" ${key!==initialTab?'hidden':''}>${body}</section>`).join('')}</div>`;
}
export function installStudentTabs() {
  function activate(tab) {
    const root = tab.closest('.student-360');
    for (const button of root.querySelectorAll('[data-student-tab]')) {
      const active = button === tab;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      root.querySelector('#' + button.getAttribute('aria-controls')).hidden = !active;
    }
  }
  document.addEventListener('click', event => {
    const library = event.target.closest('[data-library-tab]');
    if (library) {
      const root = library.closest('.student-360');
      activate(root.querySelector('[data-student-tab="communications"]'));
      const form = root.querySelector('[data-case-form="caseFiles"]');
      if (form) {
        form.closest('details').open = true;
        form.querySelector('[type=file]').focus();
      }
      return;
    }
    const tab = event.target.closest('[data-student-tab]');
    if (tab) activate(tab);
  });
  document.addEventListener('keydown', event => {
    const tab = event.target.closest?.('[data-student-tab]');
    if (!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    const tabs = [...tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(tab);
    const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) :
      tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    event.preventDefault();
    activate(next);
    next.focus();
  });
}
