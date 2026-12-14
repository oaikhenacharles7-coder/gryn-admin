import { scoped, who } from './enterprise.mjs';
import { isApplication } from './application-rules.mjs';
import { lagosDay } from './time-summary.mjs';

const months = 'January February March April May June July August September October November December'.split(' ');
const groups = {
  January: ['January', 'February', 'March'],
  May: ['April', 'May', 'June'],
  September: ['August', 'September', 'October', 'November', 'December'],
};
const choices = Object.keys(groups);
const intakeFor = month => choices.find(key => groups[key].includes(month));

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
  return months.find((month, i) => [month.toLowerCase(), month.slice(0, 3).toLowerCase(), String(i + 1), String(i + 1).padStart(2, '0')].includes(raw)) || 'Unspecified';
}

const channels = ['Agent', 'Gryn Index', 'Unclassified'];

function applicationChannel(app, lead) {
  if (app.referralId || app.agentId || lead.referralId || lead.agentId) return 'Agent';
  const source = String(lead.source || '').trim();
  if (/^(agent|referral|agent referral|agent portal)$/i.test(source)) return 'Agent';
  const sheet = (app.sheetReferral || /^Sheet referral:[ \t]*(.+)$/im.exec(app.applicationNotes || '')?.[1] || '').trim();
  if (sheet && !/^(none|n\/?a|unknown|nil|-+)$/i.test(sheet)) {
    if (/^(direct|gryn index|in.house|walk.in)$/i.test(sheet)) return 'Gryn Index';
    return sheet.includes('|') ? 'Unclassified' : 'Agent';
  }
  if (lead.studentAccountId || /^(direct|gryn index|student portal|website|walk.in)$/i.test(source)) return 'Gryn Index';
  if (!source || app.historical || lead.historical || /^(2026 backlog|historical|unknown)$/i.test(source)) return 'Unclassified';
  return 'Gryn Index';
}

function evidence(state, records) {

  const ids = new Map(records.map(({ app, reached }) => [app.id, reached]));
  for (const id of state.deposits || []) ids.get(id)?.add('Deposit paid');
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
  const management = who(state, actor)?.accessRole === 'Management';
  const data = management ? state.intakeData : state;
  if (!data) return { type: 'intake', unavailable: true };
  const leads = new Map((management ? data.leads : scoped(state, actor)).map(l => [l.id, l]));
  const channel = channels.includes(cfg.channel) ? cfg.channel : '';
  const current = lagosDay().slice(0, 4);
  const years = new Set([current]);
  const year = cfg.intakeYear || current;
  const selected = intakeFor(monthName(cfg.intake));
  const records = [];
  let missingYear = 0;
  for (const app of data.applications) {
    const lead = leads.get(app.leadId);
    if (!lead || lead.testRecord || app.testRecord || app.directVisa || !isApplication(app)) continue;
    const intakeYear = String(app.intakeYear || lead.intakeYear || '');
    const month = monthName(app.intake || lead.intake);
    if (/^\d{4}$/.test(intakeYear)) years.add(intakeYear);
    const intake = intakeFor(month);
    if (cfg.staffId && lead.staffId !== cfg.staffId) continue;
    const origin = applicationChannel(app, lead);
    if (channel && origin !== channel) continue;
    if (!years.has(intakeYear)) {
      missingYear++;
      continue;
    }
    if (year !== intakeYear || (selected && intake !== selected)) continue;
    const reached = new Set([app.status, app.visaStatus, app.handOverStatus, ...(app.reachedStatuses || [])]);
    records.push({ app, lead, month, intake, origin, reached });
  }
  evidence(data, records);
  const breakdown = channel ? [] : channels.filter(c => c !== 'Unclassified' || records.some(r => r.origin === c));
  const columns = selected ? [] : choices;
  const ungrouped = records.filter(r => !r.intake);
  const details = stages.map(([key]) => records.filter(r => r.reached.has(key)));
  const rows = stages.map(([, label], i) => [
    label, ...breakdown.map(c => details[i].filter(r => r.origin === c).length),
    ...columns.map(m => details[i].filter(r => r.intake === m).length),
    ...(ungrouped.length ? [details[i].filter(r => !r.intake).length] : []), details[i].length,
  ]);
  const staff = cfg.staffId ? ' · ' + (who(state, cfg.staffId)?.name || 'Assigned staff') : '';
  return {
    type: 'intake', title: (selected || 'All intakes') + ' ' + year + staff + (channel ? ' · ' + channel : ''),
    headers: ['Milestone', ...breakdown, ...columns, ...(ungrouped.length ? ['Needs review'] : []), selected ? 'Total' : 'Year total'],
    channel, channels, rows, details, year, years: [...years].sort().reverse(), choices, selected, missingYear, ungrouped,
    untyped: records.filter(({ app, reached }) => app.offerReceivedAt && !reached.has('Offer received C') && !reached.has('Offer received UC')).length,
  };
}
