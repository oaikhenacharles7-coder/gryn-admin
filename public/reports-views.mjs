import { panel, selectOptions, esc, button, table } from './view-controls.mjs';
import { renderReportCharts } from './report-charts.mjs?v=payments1231';
import { APP_STATUSES, VISA_STATUSES, scoped } from './enterprise.mjs';
import { REPORTS, buildReport } from './reports.mjs?v=payments1231';

export const REPORT_GROUPS={
 'Admissions & recruitment':['leads','platform','staff','converted','closed','unattended','applications','visa','followups','documents'],
 'Activity & communication':['activity','audit','tasks','issues','communication','meetings','work','mail'],
 'Payments & finance':['payments','pendingPayments','revenue','vouchers','invoices','budgets','ledger'],
 'People & HR':['payroll','queries','appraisals']
};
const activityTypes=REPORT_GROUPS['Activity & communication'];
export function reportsViews({ isHR, me, isLeadership, reportCfg, state, actor, staffOptions }) {
  function permittedReports() {
    if (isHR()) return ['payroll', 'queries', 'appraisals', 'vouchers', 'budgets', 'ledger',...activityTypes];
    if (me().accessRole === 'Marketing Team')
      return ['leads', 'platform', 'staff', 'converted', 'closed', 'unattended', 'applications', 'visa','followups','documents',...activityTypes];
    if (isLeadership()) return Object.keys(REPORTS);
    return [
      'leads',
      'platform',
      'staff',
      'converted',
      'closed',
      'unattended',
      'applications',
      'visa',
      'payments','pendingPayments',
      'revenue','followups','documents',...activityTypes,
    ];
  }
  function reportsView() {
    if (!permittedReports().includes(reportCfg.type)) reportCfg.type = permittedReports()[0];
    const r = buildReport(state, actor, reportCfg),
      staffs =
        isHR() || isLeadership()
          ? state.staff
          : state.staff.filter((u) => u.id===actor||u.managerId===actor||scoped(state, actor).some((l) => l.staffId === u.id));
    return panel(
      isLeadership() ? 'Reporting Centre' : 'My reports',
      `<div class="report-catalogue"><p>Choose a report group, then filter and download the detailed records. Figures reflect your account permissions and the data recorded in CRM.</p><div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px">${Object.entries(REPORT_GROUPS).map(([label,types])=>{const available=types.filter(k=>permittedReports().includes(k));return available.length?`<button type="button" data-report-group="${available[0]}" aria-pressed="${types.includes(reportCfg.type)}">${esc(label)} (${available.length})</button>`:''}).join('')}</div></div><div class="report-tools"><label>Report type<select data-report="type">${Object.entries(REPORT_GROUPS).map(([label,types])=>{const available=types.filter(k=>permittedReports().includes(k));return available.length?`<optgroup label="${esc(label)}">${available.map(k=>`<option value="${k}" ${k===reportCfg.type?'selected':''}>${esc(REPORTS[k])}</option>`).join('')}</optgroup>`:''}).join('')}</select></label><label>Assigned / revenue staff<select data-report="staffId"><option value="">All accessible staff</option>${staffOptions(reportCfg.staffId, staffs)}</select></label><label>Status<select data-report="status"><option value="">All statuses</option>${selectOptions([...new Set([...APP_STATUSES, ...VISA_STATUSES])], reportCfg.status)}</select></label><label>Source<select data-report="source"><option value="">All sources</option>${selectOptions([...new Set(state.leads.map((l) => l.source))], reportCfg.source)}</select></label>${
        ['applications', 'leads', 'visa', 'converted', 'closed', 'unattended', 'platform', 'staff'].includes(
          reportCfg.type,
        )
          ? [
              ['school', 'School'],
              ['country', 'Destination'],
              ['agent', 'Agent / referral'],
            ]
              .map(([key, label]) => {
                const ls = scoped(state, actor),
                  items =
                    key === 'agent'
                      ? [...new Set(ls.map((l) => l.referralId).filter(Boolean))].map((id) => [
                          id,
                          state.referrals.find((r) => r.id === id)?.name || id,
                        ])
                      : [...new Set([...ls, ...state.applications].map((r) => r[key]).filter(Boolean))]
                          .sort()
                          .map((v) => [v, v]);
                return `<label>${label}<select data-report="${key}"><option value="">All</option>${items.map(([v, t]) => `<option value="${esc(v)}" ${reportCfg[key] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
              })
              .join('')
          : ''
      }<label>Activity year<input type="number" min="2000" max="2100" data-report="year" value="${esc(reportCfg.year || '')}"></label>${reportCfg.type==='applications'?`<label>Intake year<input type="number" min="2000" max="2100" data-report="intakeYear" value="${esc(reportCfg.intakeYear || '')}"></label>`:''}<label>From<input type="date" data-report="from"  value="${reportCfg.from}"></label><label>To<input type="date" data-report="to" value="${reportCfg.to}"></label></div><div class="panel-head"><h2>${esc(r.title)} · ${r.rows.length} records</h2><div class="exports">${button('Print', 'printReport')}${button('PDF summary', 'reportExport','pdf-summary')}${['pdf', 'docx', 'xlsx', 'csv'].map((f) => button(f.toUpperCase(), 'reportExport', f)).join('')}</div></div>${reportCfg.type==='mail'&&reportCfg.mailStatus!=='ready'?'<p role="status">'+esc(reportCfg.mailStatus==='error'?'Email activity unavailable. Select the report again to retry.':'Loading recorded email activity (last 30 days if no dates selected)…')+'</p>':renderReportCharts(r)}<details class="bi-records" open><summary>View detailed records (${r.rows.length})</summary>${table(
        r.headers,
        r.rows.map((row) => row.map(esc)),
      )}</details>`,
    );
  }
  return { reportsView };
}

