import { archivedWork } from './enterprise.mjs';
import { button, empty, esc, goBtn, panel } from './view-controls.mjs';

const stages = [
  ['In review', ['In review']],
  ['Submitted', ['Application submitted']],
  ['Offer stage', ['Offer received C', 'Offer received UC']],
  ['Deposit / CAS', ['Deposit paid', 'Pre Cas', 'CAS Issued', 'Payment']],
  ['Visa', ['Visa pending', 'Visa Submitted', 'Visa Received']],
  ['Enrolled', ['Enrolled']],
];
const rejected = new Set(['Cancelled', 'Rejected', 'Closed', 'Lost', 'Defer', 'Deferred']);

export function focusDashboard({ metrics, name, queue, allowed }) {
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());
  const heading = '<section class="focus-hero"><div><p class="focus-date">' + esc(date) + '</p>' +
    '<h1>Welcome, ' + esc(name) + '.</h1><p>Track applications, deadlines and follow-ups.</p></div>' +
    (queue ? '<button class="focus-action" type="button" data-focus-open-queue>Open work queue →</button>' :
      allowed.includes('tasks') ? goBtn('Open tasks →', 'tasks') : '') + '</section>';
  if (!allowed.includes('applications')) return '<div class="focus-dashboard">' + heading + '</div>';

  const leads = new Map(metrics.leads.filter(l => !archivedWork(l)).map(l => [l.id, l]));
  const apps = metrics.apps.filter(a => leads.has(a.leadId) && !archivedWork(a) && !rejected.has(a.status));
  const counts = stages.map(([label, statuses]) => [label, apps.filter(a => statuses.includes(a.status)).length]);
  const max = Math.max(1, ...counts.map(([, count]) => count));
  const cards = [
    ['Applications', apps.length, 'Current applications in scope'],
    ['Offers', counts[2][1], 'At conditional or unconditional offer'],
    ['Deposit / CAS', counts[3][1], 'At payment, deposit or CAS stage'],
    ['Enrolments', counts[5][1], 'Confirmed enrolments in scope'],
  ];
  const totals = '<div class="focus-totals">' + cards.map(([label, count, detail]) =>
    '<article class="panel focus-stat"><span>' + label + '</span><strong>' + count + '</strong><small>' + detail + '</small></article>',
  ).join('') + '</div>';
  const bars = counts.map(([label, count]) =>
    '<div class="focus-bar"><span>' + label + '</span><span class="focus-track" aria-hidden="true"><i style="width:' +
    100 * count / max + '%"></i></span><strong>' + count + '</strong></div>',
  ).join('');
  const stamp = a => Date.parse(a.updatedAt || a.statusChangedAt || a.createdAt) || 0;
  const rows = [...apps].sort((a, b) => stamp(b) - stamp(a)).slice(0, 5).map(a => {
    const lead = leads.get(a.leadId);
    return '<tr><td>' + button(esc(lead.name), 'student360', lead.id) + '</td><td>' +
      esc(a.school || lead.school || 'School to confirm') + '</td><td><span class="focus-status">' +
      esc(a.status || 'In review') + '</span></td></tr>';
  });
  const register = panel('Recent applications',
    rows.length ? '<table class="focus-register"><thead><tr><th scope="col">Student</th><th scope="col">Institution</th><th scope="col">Stage</th></tr></thead><tbody>' +
      rows.join('') + '</tbody></table>' : empty('No current applications in your view.'),
    goBtn('View register →', 'applications'));
  return '<div class="focus-dashboard">' + heading + totals + '<div class="focus-overview">' +
    panel('Admissions pipeline', '<p class="focus-caption">Current stage for applications in your view</p>' + bars) +
    (queue ? '<div class="focus-queue">' + panel('Needs attention',
      '<div class="focus-attention"><span>Overdue application follow-ups</span><strong>' + metrics.overdue + '</strong></div>' +
      '<div class="focus-attention"><span>Unattended enquiries</span><strong>' + metrics.unattended + '</strong></div>' +
      '<div data-focus-queue></div>') + '</div>' : '') + '</div>' + register + '</div>';
}
