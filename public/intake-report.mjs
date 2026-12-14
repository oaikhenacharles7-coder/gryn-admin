import { scoped, who } from './enterprise.mjs';
import { isApplication } from './application-rules.mjs';
import { lagosDay } from './time-summary.mjs';

const months = 'January February March April May June July August September October November December'.split(' ');
const stages = [
  ['Application submitted', 'Applications submitted'],
  ['Offer received C', 'Conditional offers'],
  ['Offer received UC', 'Unconditional offers'],
  ['Deposit paid', 'Deposits received'],
  ['Pre Cas', 'Pre-CAS reached'],
  ['CAS Issued', 'CAS received'],
  ['Visa Submitted', 'Visas processed'],
  ['Visa Received', 'Visas granted'],
  ['Enrolled', 'Enrolments'],
];

function monthName(value) {
  const raw = String(value || '').trim().toLowerCase();
  return months.find((month, i) => [month.toLowerCase(), month.slice(0, 3).toLowerCase(), String(i + 1)].includes(raw)) || 'Unspecified';
}

function evidence(state, records) {
  const ids = new Map(records.map(({ app, reached }) => [app.id, reached]));
  const visas = new Map();
  for (const v of state.visas || []) {
    const reached = ids.get(v.appId);
    if (!reached || v.directEntry || v.testRecord) continue;
    visas.set(v.id, reached);
    reached.add(v.status);
  }
  for (const entry of state.audit || []) {
    const match = /^(Application|Visa) status: (.+)$/.exec(entry.action);
    if (match) (match[1] === 'Visa' ? visas : ids).get(entry.recordId)?.add(match[2]);
  }
  for (const p of state.payments || []) {
    if (!p.testRecord && p.type === 'Tuition deposit' && p.status === 'Recorded' && p.paidDate && Number(p.amount) > 0)
      ids.get(p.appId)?.add('Deposit paid');
  }
  for (const { app, reached } of records) {
    for (const update of app.externalUpdates || []) reached.add(update.status);
    if (reached.has('Visa Received')) reached.add('Visa Submitted');
    // A downstream admission result establishes submission, never the type of an earlier offer.
    if (app.submittedAt || app.offerReceivedAt || stages.slice(1).some(([key]) => reached.has(key)))
      reached.add('Application submitted');
  }
}

export function buildIntakeReport(state, actor, cfg) {
  const leads = new Map(scoped(state, actor).map(l => [l.id, l]));
  const current = lagosDay().slice(0, 4);
  const years = new Set([current]);
  const year = cfg.intakeYear || current;
  const options = new Set(['January', 'May', 'June', 'September']);
  const records = [];
  let missingYear = 0;
  for (const app of state.applications) {
    const lead = leads.get(app.leadId);
    if (!lead || lead.testRecord || app.testRecord || app.directVisa || !isApplication(app)) continue;
    const intakeYear = String(app.intakeYear || lead.intakeYear || '');
    const month = monthName(app.intake || lead.intake);
    if (/^\d{4}$/.test(intakeYear)) years.add(intakeYear);
    options.add(month);
    if (cfg.staffId && lead.staffId !== cfg.staffId) continue;
    if (!years.has(intakeYear)) {
      missingYear++;
      continue;
    }
    if (year !== intakeYear || (cfg.intake && month !== cfg.intake)) continue;
    const reached = new Set([app.status, app.visaStatus, app.handOverStatus, ...(app.reachedStatuses || [])]);
    records.push({ app, lead, month, reached });
  }
  evidence(state, records);
  const choices = [...months, 'Unspecified'].filter(m => options.has(m));
  const columns = cfg.intake ? [] : choices.filter(m => ['January', 'May', 'June', 'September'].includes(m) || records.some(r => r.month === m));
  const details = stages.map(([key]) => records.filter(r => r.reached.has(key)));
  const rows = stages.map(([, label], i) => [
    label, ...columns.map(m => details[i].filter(r => r.month === m).length), details[i].length,
  ]);
  const staff = cfg.staffId ? ' · ' + (who(state, cfg.staffId)?.name || 'Assigned staff') : '';
  return {
    type: 'intake', title: (cfg.intake || 'All intakes') + ' ' + year + staff,
    headers: ['Milestone', ...columns, cfg.intake ? 'Total' : 'Year total'],
    rows, details, year, years: [...years].sort().reverse(), choices, missingYear,
    untyped: records.filter(({ app, reached }) => app.offerReceivedAt && !reached.has('Offer received C') && !reached.has('Offer received UC')).length,
  };
}
