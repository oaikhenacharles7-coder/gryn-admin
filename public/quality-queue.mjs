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

export function reviewQueue(state, visibleApps) {
  if (!complianceRequired(state)) return '';
  const leads = new Map(state.leads.map(lead => [lead.id, lead]));
  const rows = [];
  for (const app of visibleApps) {
    if (app.historical || String(app.id).startsWith('hist26-') || app.submittedAt || app.visaId || app.status !== 'In review') continue;
    const findings = reviewFindings(app);
    if (app.complianceApproval?.status === 'Returned for correction') findings.unshift('Reviewer requested: ' + app.complianceApproval.note);
    const approved = approvalCurrent(state, app);
    if (approved && !findings.length) continue;
    const lead = leads.get(app.leadId);
    rows.push(`<li><strong>${E(lead?.name || 'Student name unavailable')}</strong> · ${E(app.school || lead?.school || 'Institution pending')} · ${E(app.course || lead?.course || 'Course pending')}<br>${E(findings.length ? findings.join(' ') : 'Documents and assessment recorded. Compliance review pending.')} <button type="button" class="secondary smallbtn" data-act="app" data-id="${E(app.id)}">Review application</button></li>`);
  }
  return `<details class="panel"><summary>Pre-submission quality review · ${rows.length}</summary><p>Current in-review applications with outstanding checks or pending compliance approval.</p>${rows.length ? '<ul>'+rows.join('')+'</ul>' : '<p>No applications currently need these checks.</p>'}</details>`;
}
