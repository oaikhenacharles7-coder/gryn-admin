import { panel, table, esc, badge, button, field, choose, selectOptions, area, $ } from './view-controls.mjs';
import { priorityPanel } from './case-priorities.mjs';
import { approvalCurrent } from './workflow-policy.mjs';
import { workflowActive, isMarketing } from './workflow-policy.mjs';
import { studentProfile } from './student-360.mjs';
import { casePanel } from './case-workspace.mjs';
import { entryDate } from './personal-workspace.mjs';
import { PROGRAMS, isApplication } from './application-rules.mjs';
import { leadStatus } from './workflow.mjs';
import { APP_STATUSES, pages, scoped, visibleLead, canEdit } from './enterprise.mjs';

export function admissionsViews({
  staffName,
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
    return ls.filter(
      (l) =>
        [l.name, l.email, l.course, l.country, l.school, l.intake, l.intakeYear, l.source, staffName(l.staffId)]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (!ownerFilter || l.staffId === ownerFilter),
    );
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
    return table(
      ['Student / source', 'Course / destination', 'Assigned staff', 'Lead status', 'Next step'],
      ls.map((l) => {
        const a = state.applications.find((a) => a.id === l.applicationId);
        return [
          `<strong>${esc(l.name)}</strong><small>Added ${entryDate(l.createdAt)}</small>${route === 'applications' ? addon.qualityBadge(l.applicationId) : ''}<small>${esc(l.email)} · ${esc(referralLabel(l))}</small>`,
          esc(l.course || 'To be confirmed') +
            '<small>' +
            esc(l.country) +
            '</small><small>' +
            esc([l.intake, l.intakeYear].filter(Boolean).join(' ')) +
            '</small>',
          esc(staffName(l.staffId)),
          badge(leadStatus(state, l)),
          `${button('Student 360°', 'student360', l.id, 'primary')}`,
        ];
      }),
    );
  }
  function leadFields(l = {}) {
    const admin = isLeadership(),
      allowed = state.staff.filter((u) => !['Owner', 'Operations', 'Management'].includes(u.accessRole));
    return `<div class="formgrid">${field('Student name', 'name', l.name, 'text', true)}${field('Email', 'email', l.email, 'email')}${field('Phone', 'phone', l.phone, 'tel')}${field('Date of birth', 'dateOfBirth', l.dateOfBirth, 'date')}${field('Passport number', 'passportNumber', l.passportNumber)}${choose('Previous visa refusal', 'refusalHistory', '<option value="">Choose</option>' + selectOptions(['Yes', 'No'], l.refusalHistory))}${choose('Travelling with dependants', 'dependentStatus', '<option value="">Choose</option>' + selectOptions(['Yes', 'No'], l.dependentStatus))}${choose('Programme level', 'program', '<option value="">Choose</option>' + selectOptions(PROGRAMS, l.program))}${choose('Assigned staff', 'staffId', staffOptions(l.staffId || actor, admin ? state.staff : me().accessRole === 'Relationship Management' ? state.staff.filter((u) => u.id === actor || u.managerId === actor) : [me()]))}${choose('Lead platform / source', 'source', selectOptions([...new Set(['Website', 'WhatsApp', 'Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'X', 'Referral', 'Walk-in', 'Other', ...(l.source ? [l.source] : [])])], l.source || 'Website'))}${ops.countryField(l.country)}${field('Course', 'course', l.course)}${ops.schoolField(l.school)}${ops.intakeFields(l)}${choose(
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
      ['Admission processor', l.admissionId ? staffName(l.admissionId) : 'Not assigned'],
      ['Relationship Manager', l.relationshipId ? staffName(l.relationshipId) : 'Not assigned'],
    ]
      .map(([k, v]) => `<div><small>${k}</small>${esc(v || 'Not provided')}</div>`)
      .join(
        '',
      )}</div><div class="assignment-note"><strong>Admin notes</strong><p>${esc(l.notes || 'No notes attached.')}</p></div>`;
  }
  function applicationsView() {
    const leads = new Map(scoped(state, actor).map((l) => [l.id, l]));
    const apps = state.applications.filter((a) => isApplication(a) && leads.has(a.leadId));
    return (
      priorityPanel(apps, leads) +
      panel(
        'Application register',
        `${filters()}<label>Submission platform<select id="submissionPlatformFilter"><option value="">All platforms</option>${[...new Map(apps.map((a) => [a.submissionPlatform?.id || 'unrecorded', a.submissionPlatform?.name || 'Not recorded'])).entries()].map(([id, name]) => `<option value="${esc(id)}" ${id === platformFilter ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label><div id="results">${appTable(apps.filter((a) => filterLeads([{ ...leadOf(a), school: a.school || leadOf(a).school, course: a.course || leadOf(a).course, country: a.country || leadOf(a).country }]).length && (!statusFilter || a.status === statusFilter)))}</div>`,
      )
    );
  }
  function appTable(apps) {
    if (platformFilter) apps = apps.filter((a) => (a.submissionPlatform?.id || 'unrecorded') === platformFilter);
    const grouped = [...new Set(apps.map((a) => a.leadId))];
    return table(
      ['Student / created', 'Applications', 'Team', 'Action'],
      grouped.map((id) => {
        const l = leadBy(id),
          all = state.applications.filter((a) => a.leadId === id && isApplication(a)),
          matches = apps.filter((a) => a.leadId === id);
        return [
          `<button type="button" class="secondary smallbtn" data-act="student360" data-id="${esc(l.id)}">${esc(l.name)}</button>${button('Student 360°', 'student360', l.id)}<small>Student added ${entryDate(l.createdAt)}</small><small>${esc(l.email)}</small><small>${esc(referralLabel(l))}</small>`,
          matches
            .map(
              (a) =>
                `<div class="application-summary"><strong>${esc(a.school || l.school || 'School to confirm')}</strong><small>${esc(a.course || l.course)} · ${esc(a.country || l.country)}</small><small>${esc(a.intake || l.intake)} ${esc(a.intakeYear || l.intakeYear)} · Created ${entryDate(a.proceededAt || a.createdAt)}</small>${badge(a.status === 'In review' && approvalCurrent(state, a) ? 'Ready for submission' : a.status)}<small>Submission route: ${a.submissionPlatform ? esc(a.submissionPlatform.kind) + ' · ' + esc(a.submissionPlatform.name) : 'Not recorded'}</small></div>`,
            )
            .join(''),
          esc(staffName(l.staffId)) + '<small>Admission: ' + esc(staffName(l.admissionId)) + '</small>',
          button(
            'Manage ' + all.length + ' application' + (all.length === 1 ? '' : 's'),
            'studentApplications',
            id,
            'primary',
          ),
        ];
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
      `<p>${esc(referralLabel(l))}</p><p>One student record · ${apps.length} of 5 application slots used. Extra applications start with the first application’s documents. Document categories, status, visa and payments remain independent. Assignment changes apply to the student’s team.</p>${apps.map((a, i) => `<section class="application-choice"><h3>Application ${i + 1} · ${esc(a.school || l.school || 'School to confirm')}</h3><p>${esc(a.course || l.course)} · ${esc(a.country || l.country)} · ${esc(a.intake || l.intake)} ${esc(a.intakeYear || l.intakeYear)}</p><p>Created ${entryDate(a.proceededAt || a.createdAt)} · ${badge(a.status === 'In review' && approvalCurrent(state, a) ? 'Ready for submission' : a.status)}</p>${button('Open application', 'app', a.id, 'primary')}${(workflowActive(state) ? isMarketing(state, actor) : isLeadership() || me().accessRole === 'Relationship Management') ? ` <button class="secondary smallbtn" data-ops="assignApplication" data-id="${esc(a.id)}">Assign student team</button>` : ''}</section>`).join('')}${apps.length < 5 && canEdit(state, actor, 'applications', l) ? button('＋ Add another application', 'addStudentApplication', id, 'primary') : ''}` +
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
