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
export function reviewQueue(state, visibleApps, expanded=false) {
  if (!complianceRequired(state)) return '';
  const leads = new Map(state.leads.map(lead => [lead.id, lead]));
  const rows = [];
  for (const app of pendingReviewApps(state, visibleApps)) {
    const findings = reviewFindings(app);
    if (app.complianceApproval?.status === 'Returned for correction') findings.unshift('Reviewer requested: ' + app.complianceApproval.note);
    const lead = leads.get(app.leadId);
    const officer=state.staff.find(u=>u.id===(lead?.admissionId||lead?.staffId));
    rows.push(`<li class="panel"><strong>${E(officer?.name||'Unassigned')}</strong> · <button type="button" class="linkbtn" data-act="previewCaseDoc" data-id="${E(app.id)}">${E(lead?.name || 'Student name unavailable')}</button> · ${E(app.school || lead?.school || 'Institution pending')} · ${E(app.course || lead?.course || 'Course pending')}<br>${findings.length?'<ul>'+findings.map(f=>'<li>'+E(f)+'</li>').join('')+'</ul>':'Documents and assessment recorded. Compliance review pending.'} <button type="button" class="secondary smallbtn" data-act="reviewCase" data-id="${E(app.id)}">Review and decide</button> <button type="button" data-act="coridrReview" data-id="${E(app.id)}">Coridr review</button><button type="button" data-act="previewCaseDoc" data-id="${E(app.id)}">Preview student documents</button><details><summary>Download originals</summary>${[...(lead?.caseDocuments||[]),...(app.documents||[])].map(d=>'<p><button type="button" data-act="doc" data-id="'+E(d.id)+'">'+E(d.name)+'</button></p>').join('')}</details></li>`);
  }
  return `<details class="panel" ${expanded?'open':''}><summary>Pre-submission quality review · ${rows.length}</summary><p><span role="status" data-queue-feedback></span> Current in-review applications with outstanding checks or pending compliance approval.</p>${rows.length ? '<ul>'+rows.join('')+'</ul>' : '<p>No applications currently need these checks.</p>'}</details>`;
}

