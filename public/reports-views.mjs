import { panel, selectOptions, esc, button, table } from './view-controls.mjs';
import { renderReportCharts } from './report-charts.mjs?v=start2';
import { APP_STATUSES, VISA_STATUSES, scoped } from './enterprise.mjs';
import { REPORTS, buildReport } from './reports.mjs';

export function reportsViews({ isHR, me, isLeadership, reportCfg, state, actor, staffOptions }) {
  function permittedReports() {
    if (isHR()) return ['intake', 'payroll', 'queries', 'appraisals', 'vouchers', 'budgets', 'ledger'];
    if (me().accessRole === 'Marketing Team')
      return ['leads', 'platform', 'staff', 'converted', 'closed', 'unattended', 'applications', 'intake', 'visa'];
    if (isLeadership()) return Object.keys(REPORTS);
    return [
      'leads',
      'platform',
      'staff',
      'converted',
      'closed',
      'unattended',
      'intake',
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
    const typeControl = `<label>Report type<select data-report="type">${permittedReports()
        .map((k) => `<option value="${k}" ${k === reportCfg.type ? 'selected' : ''}>${REPORTS[k]}</option>`)
        .join(
          '',
        )}</select></label>`;
    if (r.unavailable) return panel('Reports', typeControl + '<p>Intake data is unavailable. Please refresh or contact Operations.</p>');
    const exports = `<div class="exports">${button('Print', 'printReport')}${['pdf', 'docx', 'xlsx', 'csv'].map((f) => button(f.toUpperCase(), 'reportExport', f)).join('')}</div>`;
    const heading = isLeadership() ? 'Analysis centre' : 'My reports';
    if (r.type === 'intake') {
      const drilldown = r.rows.map(([label], i) => {
        const cases = r.details[i];
        if (!cases.length) return '';
        return `<details class="bi-records"><summary>${label} (${cases.length})</summary>${table(
          ['Source', 'Start month', 'Student', 'School', 'Course', 'Current status'],
          cases.map(({ origin, month, lead, app }) =>
            [origin, month, lead.name, app.school || lead.school, app.course || lead.course, app.status].map(esc)),
        )}</details>`;
      }).join('');
      return panel(heading, `
        <div class="report-tools">${typeControl}
          <label>Intake year<select data-report="intakeYear">${selectOptions(r.years, r.year)}</select></label>
          <label>Intake<select data-report="intake"><option value="">Full year</option>${selectOptions(r.choices, r.selected)}</select></label>
          <label>Application source<select data-report="channel"><option value="">Compare all</option>${selectOptions(r.channels, r.channel)}</select></label>
          <label>Assigned staff<select data-report="staffId"><option value="">All accessible staff</option>${staffOptions(reportCfg.staffId, staffs)}</select></label>
        </div>
        <div class="panel-head"><h2>${esc(r.title)}</h2>${exports}</div>
        <p>January covers Jan–Mar · May covers Apr–Jun · September covers Aug–Dec</p>
        ${r.ungrouped.length ? `<details><summary>Needs review (${r.ungrouped.length}) · July or missing month · annual totals only</summary>${table(
          ['Start month', 'Student', 'School'],
          r.ungrouped.map(({month, lead, app}) => [month, lead.name, app.school || lead.school].map(esc)),
        )}</details>` : ''}
        ${!r.channel ? '<p>Source and intake columns show two breakdowns of the same total. Unclassified records need source confirmation.</p>' : ''}
        <p>Each application counts once per milestone. Later outcomes count as submissions. Visas processed includes submitted and granted visas.</p>
        ${table(r.headers.map(esc), r.rows.map(row => row.map((value, i) =>
          i === row.length - 1 ? '<strong>' + value + '</strong>' : esc(value))))}
        <p>Deposits count applications with a recorded deposit. Earlier stages may be missing from historical records.</p>
        ${r.untyped ? `<p>${r.untyped} offers have no recorded type and are excluded from both offer totals.</p>` : ''}
        ${r.missingYear ? `<p>${r.missingYear} applications across all intakes lack an intake year and are excluded.</p>` : ''}
        ${drilldown ? '<h3>Applications by milestone</h3>' + drilldown : '<p>No recorded milestones for this selection.</p>'}
      `);
    }
    return panel(
      heading,
      `<div class="report-tools">${typeControl}<label>Assigned / revenue staff<select data-report="staffId"><option value="">All accessible staff</option>${staffOptions(reportCfg.staffId, staffs)}</select></label><label>Status<select data-report="status"><option value="">All statuses</option>${selectOptions([...new Set([...APP_STATUSES, ...VISA_STATUSES])], reportCfg.status)}</select></label><label>Source<select data-report="source"><option value="">All sources</option>${selectOptions([...new Set(state.leads.map((l) => l.source))], reportCfg.source)}</select></label>${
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
      }<label>Year<input type="number" min="2000" max="2100" data-report="year" value="${esc(reportCfg.year || '')}"></label><label>From<input type="date" data-report="from"  value="${reportCfg.from}"></label><label>To<input type="date" data-report="to" value="${reportCfg.to}"></label></div><div class="panel-head"><h2>${esc(r.title)} · ${r.rows.length} records</h2>${exports}</div>${renderReportCharts(r)}<details class="bi-records"><summary>View detailed records (${r.rows.length})</summary>${table(
        r.headers,
        r.rows.map((row) => row.map(esc)),
      )}</details>`,
    );
  }
  return { reportsView };
}
