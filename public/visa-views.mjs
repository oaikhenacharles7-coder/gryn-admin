import { panel, table, esc, badge, button, choose, selectOptions, field, area } from './view-controls.mjs';
import { workflowPanel } from './workflow-review.mjs';
import { admissionCanFollowVisa } from './visa-permissions.mjs';
import { entryDate } from './personal-workspace.mjs';
import { VISA_STATUSES, who, visibleLead, canEdit } from './enterprise.mjs';
import { visaDocumentLabel } from './visa-document-categories.mjs';

export function visaViews({
  state,
  leadBy,
  actor,
  me,
  filters,
  filterLeads,
  statusFilter,
  appBy,
  staffName,
  leadDetails,
  staffOptions,
  documentCategories,
  docsList,
  dialog,
}) {
  function visaView() {
    const vs = state.visas.filter((v) => {
      const l = leadBy(v.leadId);
      return (
        visibleLead(state, actor, l) &&
        (['Owner', 'Operations', 'Relationship Management'].includes(me().accessRole) ||
          v.assigneeId === actor ||
          admissionCanFollowVisa(state, actor, v))
      );
    });
    return panel(
      'Visa register',
      `${filters()}<div id="results">${visaTable(vs.filter((v) => filterLeads([leadBy(v.leadId)]).length && (!statusFilter || v.status === statusFilter)))}</div>`,
    );
  }
  function visaTable(vs) {
    return table(
      ['Student / destination', 'School / course', 'Visa type', 'Visa staff', 'Status', 'Action'],
      vs.map((v) => {
        const l = leadBy(v.leadId);
        return [
          `<strong>${esc(l.name)}</strong><small>Created ${entryDate(v.createdAt)}</small><small>${esc(appBy(v.appId)?.country || l.country)}</small>`,
          esc(appBy(v.appId)?.school || l.school) +
            '<small>' +
            esc(appBy(v.appId)?.course || l.course) +
            '</small>',
          esc(v.type),
          esc(staffName(v.assigneeId)),
          badge(v.status),
          button('Open Visa record', 'visa', v.id, 'primary'),
        ];
      }),
    );
  }
  function visaApprovalPanel(v) {
    const a = v.submissionApproval,
      officer = who(state, v.assigneeId),
      pending = a?.status === 'Requested' && a.staffId === v.assigneeId;
    return `<section class="info"><strong>Visa submission approval</strong><p>Owner, Operations and Relationship Managers may submit from the Visa menu. Admission Officers need approval from their own Relationship Manager. Save any form changes before requesting or deciding approval.</p>${admissionCanFollowVisa(state, actor, v) ? button('Request visa update', 'visaFollowup', v.id) : ''}${(
      v.visaFollowups || []
    )
      .slice(-5)
      .map((f) => `<p>${esc(staffName(f.by))} · ${esc(f.note)} · ${entryDate(f.at)}</p>`)
      .join(
        '',
      )}${a ? `<p>${esc(a.status)} · ${esc(staffName(a.staffId))}${a.approvedBy ? ' · Approved by ' + esc(staffName(a.approvedBy)) : ''}${a.usedAt ? ' · Used for submission' : ''}</p>` : ''}${me().accessRole === 'Admission Team' && v.assigneeId === actor && !['Visa Submitted', 'Visa Received', 'Enrolled'].includes(v.status) && !pending && !(a?.status === 'Approved' && !a.usedAt && a.staffId === actor && a.approvedBy === me().managerId) ? button('Request manager approval', 'requestVisaApproval', v.id) : ''}${me().accessRole === 'Relationship Management' && pending && a.managerId === actor && officer?.managerId === actor ? button('Approve visa submission', 'approveVisaSubmission', v.id, 'primary') + button('Decline request', 'declineVisaSubmission', v.id) : ''}</section>`;
  }
  function visaDialog(id) {
    const v = state.visas.find((v) => v.id === id),
      l = leadBy(v?.leadId);
    if (!v || !visibleLead(state, actor, l)) throw Error('Visa not available');
    const edit =
      canEdit(state, actor, 'visa', l) &&
      (['Owner', 'Operations', 'Relationship Management'].includes(me().accessRole) || v.assigneeId === actor);
    const destination = appBy(v.appId)?.country || l.country || '';
    const body =
      leadDetails(l) +
      workflowPanel(state, actor, appBy(v.appId), v) +
      visaApprovalPanel(v) +
      (v.visaSubmittedAt
        ? '<p class="hint">Submitted ' +
          entryDate(v.visaSubmittedAt) +
          ' by ' +
          esc(staffName(v.submittedBy)) +
          ' · Assigned to ' +
          esc(staffName(v.assigneeId)) +
          '</p>'
        : '') +
      `<div class="info">Linked Application: ${esc(v.appId.slice(0, 10))}. Status changes here update the Application and lead automatically.</div>` +
      (edit
        ? `<div class="formgrid">${choose('Visa status', 'status', selectOptions(VISA_STATUSES, v.status))}${choose('Visa application type', 'type', selectOptions(['Study visa', 'Visit visa', 'Tourism visa'], v.type))}${field('Passport / reference', 'passport', v.passport)}${field('Planned travel date', 'travelDate', v.travelDate, 'date')}${field('Visa appointment date', 'appointmentDate', v.appointmentDate, 'date')}${field('Application reference', 'reference', v.reference)}${['Owner', 'Operations', 'Relationship Management'].includes(me().accessRole) ? choose('Assign Visa task to staff', 'assigneeId', staffOptions(v.assigneeId, me().accessRole === 'Relationship Management' ? state.staff.filter((u) => u.id === actor || u.managerId === actor) : state.staff)) : ''}${area('Visa working notes', 'notes', v.notes)}</div><div class="docbox" data-visa-destination="${esc(destination)}"><p class="hint">Upload visa-fee and health-cover evidence here. CRM accounting receipts and tuition deposits remain in the Payment register.</p><label for="files">Visa documents</label><input id="files" type="file" name="files" multiple accept=".pdf,.jpg,.jpeg,.png,.docx"><p class="hint">Upload together, then choose categories. Images convert to PDF; maximum 10 MB per file.</p><div id="bulkCategories"></div></div>`
        : `<div class="detailgrid"><div><small>Visa type</small>${esc(v.type)}</div><div><small>Status</small>${badge(v.status)}</div></div>`) +
      '<h3>Visa documents</h3>' +
      (edit ? documentCategories(v.documents || [], false, true, destination, v.type) : docsList(v.documents || [], d => visaDocumentLabel(d.category,destination,v.type))) +
      '<h3 style="margin-top:20px">Linked application documents</h3>' +
      docsList(appBy(v.appId).documents) +
      `<div class="inline-actions">${edit ? button('Payment · create register record', 'visaPayment', id) : ''}${button('View linked Application', 'app', v.appId)}</div>`;
    dialog('Visa · ' + l.name, body, edit ? 'visa' : '', id);
  }
  return { visaView, visaTable, visaDialog };
}

