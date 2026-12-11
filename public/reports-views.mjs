import { panel, selectOptions, esc, button, table } from './view-controls.mjs';
import { renderReportCharts } from './report-charts.mjs?v=start2';
import { APP_STATUSES, VISA_STATUSES, scoped } from './enterprise.mjs';
import { REPORTS, buildReport } from './reports.mjs';

export function reportsViews({ isHR, me, isLeadership, reportCfg, state, actor, staffOptions }) {
  function permittedReports() {
    if (isHR()) return ['payroll', 'queries', 'appraisals', 'vouchers', 'budgets', 'ledger'];
    if (me().accessRole === 'Marketing Team')
      return ['leads', 'platform', 'staff', 'converted', 'closed', 'unattended', 'applications', 'visa'];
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
      'payments',
      'revenue',
    ];
  }
  function reportsView() {
    if (!permittedReports().includes(reportCfg.type)) reportCfg.type = permittedReports()[0];
    const r = buildReport(state, actor, reportCfg),
      staffs =
        isHR() || isLeadership()
          ? state.staff
          : state.staff.filter((u) => scoped(state, actor).some((l) => l.staffId === u.id));
    return panel(
      isLeadership() ? 'Analysis centre' : 'My reports',
      `<div class="report-tools"><label>Report type<select data-report="type">${permittedReports()
        .map((k) => `<option value="${k}" ${k === reportCfg.type ? 'selected' : ''}>${REPORTS[k]}</option>`)
        .join(
          '',
        )}</select></label><label>Assigned / revenue staff<select data-report="staffId"><option value="">All accessible staff</option>${staffOptions(reportCfg.staffId, staffs)}</select></label><label>Status<select data-report="status"><option value="">All statuses</option>${selectOptions([...new Set([...APP_STATUSES, ...VISA_STATUSES])], reportCfg.status)}</select></label><label>Source<select data-report="source"><option value="">All sources</option>${selectOptions([...new Set(state.leads.map((l) => l.source))], reportCfg.source)}</select></label>${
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
      }<label>Year<input type="number" min="2000" max="2100" data-report="year" value="${esc(reportCfg.year || '')}"></label><label>From<input type="date" data-report="from"  value="${reportCfg.from}"></label><label>To<input type="date" data-report="to" value="${reportCfg.to}"></label></div><div class="panel-head"><h2>${esc(r.title)} · ${r.rows.length} records</h2><div class="exports">${button('Print', 'printReport')}${['pdf', 'docx', 'xlsx', 'csv'].map((f) => button(f.toUpperCase(), 'reportExport', f)).join('')}</div></div>${renderReportCharts(r)}<details class="bi-records"><summary>View detailed records (${r.rows.length})</summary>${table(
        r.headers,
        r.rows.map((row) => row.map(esc)),
      )}</details>`,
    );
  }
  return { reportsView };
}
