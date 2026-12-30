import {pendingAllocations} from './student-allocation.mjs';
import {leadQueue} from './lead-priority.mjs';
import {applicationReference,applicationSearchTerms,studentIdLabel} from './application-identifiers.mjs';
import { panel, table, esc, badge, button, field, choose, selectOptions, area, $ } from './view-controls.mjs';
import { priorityPanel } from './case-priorities.mjs';
import { approvalCurrent } from './workflow-policy.mjs';
import { workflowActive, isMarketing, teamWorkflow, admissionLabel, admissionOfficer, canAssignAdmissions, hasOpenAdmissionsCase } from './workflow-policy.mjs';
import { studentProfile } from './student-360.mjs';
import { casePanel } from './case-workspace.mjs';
import { entryDate } from './personal-workspace.mjs';
import { PROGRAMS, isApplication } from './application-rules.mjs';
import { leadStatus } from './workflow.mjs';
import { APP_STATUSES, pages, scoped, visibleLead, visibleApplication, canEdit } from './enterprise.mjs';

export function admissionsViews({
  staffName,
  focus,
  q,
  ownerFilter,
  isLeadership,
  filters,
  state,
  actor,
  statusFilter,
  route,
  addon,
  staffOptions,
  me,
  ops,
  appBy,
  platformFilter,
  leadOf,
  leadBy,
  dialog,
}) {
  function filterLeads(ls) {
    const term=q.trim().toLowerCase(), references=new Map();
    if(term&&ls.some(l=>!l.applicationSearchTerms)) for(const app of state.applications){
      const values=references.get(app.leadId)||[];values.push(...applicationSearchTerms(app));references.set(app.leadId,values);
    }
    return ls.filter(l=>(!ownerFilter||l.staffId===ownerFilter)&&(!term||
      [l.name,l.email,l.course,l.country,l.school,l.intake,l.intakeYear,l.source,staffName(l.staffId),...(l.applicationSearchTerms??references.get(l.id)??[])]
        .join(' ').toLowerCase().includes(term)));
  }
  function leadsView() {
    return (
      (isLeadership()
        ? '<p><button class="secondary smallbtn" data-route="settings">School directory & historical CSV import →</button></p>'
        : '') +
      panel(
        'Lead directory',
        `${filters()}<div id="results">${leadTable(filterLeads(scoped(state, actor)).filter((l) => !statusFilter || leadStatus(state, l) === statusFilter))}</div>`,
      )
    );
  }
  function leadTable(ls) {
    const {rows,count} = leadQueue(ls,state.applications);
    const byId = new Map(state.applications.map(a => [a.id,a]));
    const summary = count ? `<div class="lead-intake" role="status"><strong>${count} new ${count===1?'lead':'leads'}</strong>Newest first · Assign or record a follow-up to clear the New label.</div>` : '';
    return summary + table(
      ['Student / source', 'Course / destination', 'Assigned staff', 'Lead status', 'Next step'],
      rows.map((l,index) => {
        const a = byId.get(l.applicationId);
        return [
          `${index<count?'<span class="lead-new">New</span>':''}<strong>${esc(l.name)}</strong><small>Added ${entryDate(l.createdAt)}</small>${route === 'applications' ? addon.qualityBadge(l.applicationId) : ''}<small>${esc(l.email)} · ${esc(referralLabel(l))}</small>`,
          esc(l.course || 'To be confirmed') +
            '<small>' +
            esc(l.country) +
            '</small><small>' +
            esc([l.intake, l.intakeYear].filter(Boolean).join(' ')) +
            '</small>',
          esc(staffName(l.staffId)),
          badge(leadStatus(state, l)),
          `${button('Student 360°', 'student360', l.id, 'primary')}${teamWorkflow(state)&&a&&hasOpenAdmissionsCase(state,l)&&canAssignAdmissions(state,actor,l)&&!admissionOfficer(state,l)?`<button type="button" class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(a.id)}">Allocate Admissions</button>`:''}`,
        ];
      }),
    );
  }
  function leadFields(l = {}) {
    const admin = isLeadership(),
      allowed = state.staff.filter((u) => !['Owner', 'Operations', 'Management'].includes(u.accessRole));
    const referrals=(state.referralDirectory||state.referrals||[]).filter(r=>r.accountType!=='student'&&!r.parentAgentId);
    const selected=l.referralId||'';
    const options=referrals.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?'selected':''} ${(selected&&r.id!==selected||r.accessStatus==='Suspended'&&r.id!==selected)?'disabled':''}>${esc(r.name)}${r.accessStatus==='Pending'?' (pending activation)':r.accessStatus==='Suspended'?' (suspended)':''}</option>`).join('');
    const referralField=`<label data-referral-field ${l.source==='Referral'?'':'hidden'}>Registered referral<select name="referralId" ${l.source==='Referral'?'required':'disabled'}><option value="">Choose referral</option>${options}${selected&&!referrals.some(r=>r.id===selected)?`<option value="${esc(selected)}" selected>Existing linked referral</option>`:''}</select></label>`;
    return `<div class="formgrid">${field('Student name', 'name', l.name, 'text', true)}${field('Email', 'email', l.email, 'email')}${field('Phone', 'phone', l.phone, 'tel')}${field('Date of birth', 'dateOfBirth', l.dateOfBirth, 'date')}${field('Passport number', 'passportNumber', l.passportNumber)}${choose('Previous visa refusal', 'refusalHistory', '<option value="">Choose</option>' + selectOptions(['Yes', 'No'], l.refusalHistory))}${choose('Travelling with dependants', 'dependentStatus', '<option value="">Choose</option>' + selectOptions(['Yes', 'No'], l.dependentStatus))}${choose('Programme level', 'program', '<option value="">Choose</option>' + selectOptions(PROGRAMS, l.program))}${choose('Assigned staff', 'staffId', staffOptions(l.staffId || actor, admin ? state.staff : me().accessRole === 'Relationship Management' ? state.staff.filter((u) => u.id === actor || u.id===l.staffId || u.managerId === actor) : [me()]))}${choose('Lead platform / source', 'source', selectOptions([...new Set(['Website', 'WhatsApp', 'Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'X', 'GII', 'Referral', 'Walk-in', 'Other', ...(l.source ? [l.source] : [])])], l.source || 'Website'))}${referralField}${ops.countryField(l.country)}${field('Course', 'course', l.course)}${ops.schoolField(l.school)}${ops.intakeFields(l)}${teamWorkflow(state)&&state.staff.find(u=>u.id===l.relationshipId)?.accessRole==='Marketing Team'?`<p><strong>Marketing relationship contact</strong> · ${esc(staffName(l.relationshipId))}</p>`:choose(
      'Relationship Manager',
      'relationshipId',
      '<option value="">Not assigned</option>' +
        staffOptions(
          l.relationshipId,
          state.staff.filter((u) => u.accessRole === 'Relationship Management'),
        ),
    )}${isLeadership() ? choose('Lead came from staff (auto-assign new lead)', 'createdByStaffId', '<option value="">Admin / shared source</option>' + staffOptions(l.createdByStaffId)) : ''}${admin ? area('Admin notes', 'notes', l.notes) : area('My working notes', 'staffNotes', l.staffNotes)}${l.id ? choose('Lead status (independent of Application)', 'leadStatus', selectOptions([...new Set([...APP_STATUSES, leadStatus(state, l)])], leadStatus(state, l)), !!appBy(l.applicationId)?.visaId || me().accessRole === 'Marketing Team') : ''}</div><div class="docbox"><label>Student documents for applications<input name="files" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" multiple></label><div id="bulkCategories"></div></div>`;
  }
  function referralLabel(l) {
    return l.referralId
      ? 'Referral · ' +
          (state.referrals?.find((r) => r.id === l.referralId)?.name || l.referralName || 'Registered referral')
      : l.source || '';
  }
  function leadDetails(l) {
    return `<div class="detailgrid">${[
      ['Source / referral', referralLabel(l)],
      ['Campaign', l.campaign],
      ['Program interest', l.program],
      ['Email', l.email],
      ['Phone', l.phone],
      ['Destination', l.country],
      ['Course', l.course],
      ['Intake', [l.intake, l.intakeYear].filter(Boolean).join(' ')],
      ['School', l.school],
      ['Assigned staff', staffName(l.staffId)],
      ['Admissions processing', admissionLabel(state,l)],
      [state.staff.find(u=>u.id===l.relationshipId)?.accessRole==='Marketing Team'?'Marketing relationship contact':'Relationship Manager', l.relationshipId ? staffName(l.relationshipId) : 'Not assigned'],
    ]
      .map(([k, v]) => `<div><small>${k}</small>${esc(v || 'Not provided')}</div>`)
      .join(
        '',
      )}</div><div class="assignment-note"><strong>Admin notes</strong><p>${esc(l.notes || 'No notes attached.')}</p></div>`;
  }
  function applicationsView() {
    const leads = new Map(state.leads.filter(l=>visibleApplication(state,actor,l)).map(l=>[l.id,l]));
    const apps = state.applications.filter((a) => isApplication(a) && visibleApplication(state,actor,leads.get(a.leadId),a));
    const filtered = apps.filter(a =>
      filterLeads([{ ...leadOf(a), school: a.school || leadOf(a).school, course: a.course || leadOf(a).course, country: a.country || leadOf(a).country, applicationSearchTerms:applicationSearchTerms(a) }]).length &&
      (!statusFilter || a.status === statusFilter));
    const platforms = [...new Map(apps.map(a => [a.submissionPlatform?.id || 'unrecorded', a.submissionPlatform?.name || 'Not recorded'])).entries()];
    const platform = `<label class="register-platform">Submission platform<select id="submissionPlatformFilter">
      <option value="">All platforms</option>${platforms.map(([id, name]) =>
        `<option value="${esc(id)}" ${id === platformFilter ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`;
    const priorities = priorityPanel(apps, leads);
    const pending=pendingAllocations(state,actor,apps,leads);
    const allocation=pending.length?`<details class="panel"><summary>Awaiting Admissions allocation · ${pending.length} students</summary>${pending.map(a=>`<p>${esc(leads.get(a.leadId)?.name)} <button type="button" class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(a.id)}">Allocate</button></p>`).join('')}</details>`:'';
    const linked=pendingAllocations(state,actor,apps,leads,true);
    const handoffs=linked.length?`<details class="panel"><summary>Referral linked · choose processing officer · ${linked.length}</summary><p>The referral is recorded. Choose who will process each student’s applications.</p>${linked.map(a=>`<p>${esc(leads.get(a.leadId)?.name)} <button type="button" class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(a.id)}">Assign staff</button></p>`).join('')}</details>`:'';
    const results = allocation+handoffs+`<div id="results">${appTable(filtered)}</div>`;
    if (!focus) return priorities + panel('Application register', filters() + platform + results);
    return `<section class="panel register-surface" aria-label="Application register">
      <div class="register-header"><div><h2>Application register</h2><p>${apps.length} applications · ${new Set(apps.map(a => a.leadId)).size} students in your view</p></div></div>
      <div class="register-filters">${filters()}${platform}</div>${results}</section>
      <details class="panel register-priorities"><summary>Application priorities</summary>${priorities}</details>`;
  }
  function appTable(apps) {
    const groups = new Map();
    for (const app of apps) {
      if (platformFilter && (app.submissionPlatform?.id || 'unrecorded') !== platformFilter) continue;
      const group = groups.get(app.leadId) || [];
      group.push(app);
      groups.set(app.leadId, group);
    }
    return table(
      ['Student', 'Applications', 'Team', 'Action'],
      [...groups].flatMap(([id, matches]) => {
        const lead = leadBy(id);
        if (!lead) return [];
        const initials = (lead.name || '').trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
        const name = visibleLead(state,actor,lead)?`<button type="button" class="register-name" data-act="student360" data-id="${esc(id)}">${esc(lead.name)}</button>`:`<strong>${esc(lead.name)}</strong>`;
        const student = `<div class="register-student"><span class="register-avatar" aria-hidden="true">${esc(initials)}</span>
          <div>${name}<small>${esc(lead.email)}</small><small>${esc(referralLabel(lead))}</small>
          <small>Added ${entryDate(lead.createdAt)}</small></div></div>`;
        const applications = matches.map(app => {
          const course = [app.course || lead.course, app.country || lead.country].filter(Boolean).join(' · ');
          const intake = [app.intake || lead.intake, app.intakeYear || lead.intakeYear].filter(Boolean).join(' ');
          const status = app.status === 'In review' && approvalCurrent(state, app) ? 'Ready for submission' : app.status;
          return `<div class="application-summary"><div class="register-case-head"><strong>${esc(app.school || lead.school || 'School to confirm')}</strong>${badge(status)}</div>
            ${course ? `<small>${esc(course)}</small>` : ''}
            <small>${intake ? esc(intake) + ' · ' : ''}Created ${entryDate(app.proceededAt || app.createdAt)}</small>
            <small class="application-reference" style="overflow-wrap:anywhere">Application ID · ${esc(applicationReference(app))}</small><small>Student ID · ${esc(studentIdLabel(app))}</small>
            <small>Submission route · ${app.submissionPlatform ? esc([app.submissionPlatform.kind, app.submissionPlatform.name].filter(Boolean).join(' · ')) : 'Unrecorded'}</small></div>`;
        }).join('');
        return [[student, applications,
          `<div class="register-assignment">${esc(staffName(lead.staffId))}<small>Admissions · ${esc(admissionLabel(state,lead))}</small></div>`,
          (visibleLead(state,actor,lead)?button('Student 360° <span aria-hidden="true">↗</span>', 'studentApplications', id, 'secondary register-profile-button'):matches.map(a=>button('Open application · '+(a.school||lead.school||a.applicationReference||''),'app',a.id,'secondary')).join(''))+(teamWorkflow(state)&&hasOpenAdmissionsCase(state,lead)&&canAssignAdmissions(state,actor,lead)?`<button type="button" class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(matches[0].id)}">${admissionOfficer(state,lead)?'Transfer Admissions':'Allocate Admissions'}</button>`:''),
        ]];
      }),
    );
  }
  function chooseAttachmentStudent(file) {
    const students = state.leads
      .filter((l) => canEdit(state, actor, 'leads', l))
      .sort((a, b) => a.name.localeCompare(b.name));
    dialog(
      'Save attachment to student profile',
      `<p>${esc(file.name)}</p><label>Find student<input type="search" data-find-student placeholder="Name, email or student reference"></label><label>Student<select data-mail-student></select></label><div class="inline-actions"><button type="button" data-act="close">Cancel</button><button type="button" data-open-student disabled>Continue to student profile</button></div>`,
    );
    const search = $('[data-find-student]'),
      select = $('[data-mail-student]'),
      open = $('[data-open-student]');
    function filter() {
      const term = search.value.trim().toLowerCase();
      const matches = students.filter((l) =>
        [l.name, l.email, l.id].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(term),
        ),
      );
      select.replaceChildren(new Option(matches.length ? 'Select a student' : 'No matching students', ''));
      for (const l of matches) select.add(new Option([l.name, l.email, l.id].filter(Boolean).join(' · '), l.id));
      open.disabled = true;
    }
    search.oninput = filter;
    select.onchange = () => (open.disabled = !select.value);
    filter();
    open.onclick = () => {
      const l = leadBy(select.value);
      if (!l || !canEdit(state, actor, 'leads', l)) return;
      const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
      const attachment = new File([bytes], file.name, { type: file.preview || 'application/octet-stream' });
      dialog('Student 360° · ' + l.name, studentProfile(state, l.id, pages(state, actor), 'communications'));
      $('#dialogbody [data-case-workspace]').pendingMailFile = attachment;
    };
  }
  function studentApplications(id) {
    const l = leadBy(id);
    if (!l || !visibleLead(state, actor, l)) throw Error('Student not available.');
    return dialog('Student 360° · ' + l.name, studentProfile(state, id, pages(state, actor), 'applications'));
  }
  function manageStudentApplications(id) {
    const l = leadBy(id);
    if (!l || !visibleLead(state, actor, l)) throw Error('Student not available.');
    const apps = state.applications.filter((a) => a.leadId === id);
    dialog(
      'Applications · ' + l.name,
      `<p>${esc(referralLabel(l))}</p><p>One student record · ${apps.length} of 5 application slots used. Extra applications start with the first application’s documents. Document categories, status, visa and payments remain independent. Assignment changes apply to the student’s team.</p>${apps.map((a, i) => `<section class="application-choice"><h3>Application ${i + 1} · ${esc(a.school || l.school || 'School to confirm')}</h3><p>${esc(a.course || l.course)} · ${esc(a.country || l.country)} · ${esc(a.intake || l.intake)} ${esc(a.intakeYear || l.intakeYear)}</p><p>Application ID · ${esc(applicationReference(a))}<br>Student ID · ${esc(studentIdLabel(a))}</p><p>Created ${entryDate(a.proceededAt || a.createdAt)} · ${badge(a.status === 'In review' && approvalCurrent(state, a) ? 'Ready for submission' : a.status)}</p>${button('Open application', 'app', a.id, 'primary')}${(teamWorkflow(state)?hasOpenAdmissionsCase(state,l)&&canAssignAdmissions(state,actor,l):workflowActive(state) ? isMarketing(state, actor) : isLeadership() || me().accessRole === 'Relationship Management') ? ` <button class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(a.id)}">${teamWorkflow(state)?"Allocate / transfer Admissions":"Assign student team"}</button>` : ''}</section>`).join('')}${apps.length < 5 && canEdit(state, actor, 'applications', l) ? button('＋ Add another application', 'addStudentApplication', id, 'primary') : ''}` +
        casePanel(l.id),
    );
  }
  function extraApplicationDialog(id) {
    const l = leadBy(id);
    if (!l || !canEdit(state, actor, 'applications', l)) throw Error('Application access required.');
    dialog(
      'New application · ' + l.name,
      `<div class="formgrid">${ops.schoolField()}${field('Course', 'course', '', 'text', true)}${ops.countryField(l.country)}${ops.intakeFields()}</div>`,
      'multiApplication',
      id,
    );
  }
  return {
    filterLeads,
    leadsView,
    leadTable,
    leadFields,
    leadDetails,
    applicationsView,
    appTable,
    chooseAttachmentStudent,
    studentApplications,
    manageStudentApplications,
    extraApplicationDialog,
  };
}


