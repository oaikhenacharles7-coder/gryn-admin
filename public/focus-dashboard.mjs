import { archivedWork, taskDay } from './enterprise.mjs';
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

export function focusDashboard({ metrics, name, queue, allowed, tasks, actor }) {
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date());
  const taskCount = tasks.filter(t => t.staffId === actor && !t.done && t.day === taskDay()).length;
  const priorities = [
    ['Due today', 'My open tasks', taskCount, 'tasks', 'today'],
    ['Overdue', 'Application follow-ups', queue?.followups?.length??metrics.overdue, 'applications', 'overdue'],
    ['Unattended leads','Enquiries to review',metrics.unattended,'leads','unattended'],
    ['Unattended cases','Applications to review',queue?.cases?.length??metrics.unworked,'applications','cases'],
  ].filter(([, , , route]) => allowed.includes(route));
  const queueButton = '<button class="focus-action" type="button" data-focus-open-queue>Open work queue →</button>';
  const heading = '<section class="focus-hero"><div><p class="focus-date">' + esc(date) + '</p>' +
    '<h1>Today’s work</h1><p>' + esc(name) + '</p></div>' + (queue ? queueButton : '') + '</section>';
  const agenda = priorities.length ? '<section class="focus-agenda" aria-label="Work priorities">' +
    priorities.map(([label, description, count, route, kind]) =>
      '<button class="focus-priority focus-' + kind + '" type="button" ' + (kind==='overdue'?'data-act="attention" data-id="followups"':kind==='cases'?'data-act="attention" data-id="cases"':kind==='unattended'?'data-act="attention" data-id="leads"':'data-route="'+route+'"') + '>' +
      '<span><b>' + label + '</b><small>' + description + '</small></span><strong>' + count +
      '</strong><span class="focus-arrow" aria-hidden="true">→</span></button>',
    ).join('') + '</section>' : '';
  const workQueue = queue ? '<section class="focus-queue" data-focus-queue></section>' : '';
  if (!allowed.includes('applications')) {
    return '<div class="focus-dashboard">' + heading + agenda + workQueue + '</div>';
  }

  const leads = new Map((metrics.caseLeads||metrics.leads).filter(l => !archivedWork(l)).map(l => [l.id, l]));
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
    return '<tr><td>' + (metrics.leads.some(l=>l.id===lead.id)?button(esc(lead.name),'student360',lead.id):button(esc(lead.name),'app',a.id)) + '</td><td>' +
      esc(a.school || lead.school || 'School to confirm') + '</td><td><span class="focus-status">' +
      esc(a.status || 'In review') + '</span></td></tr>';
  });
  const register = panel('Recent applications',
    rows.length ? '<table class="focus-register"><thead><tr><th scope="col">Student</th><th scope="col">Institution</th><th scope="col">Stage</th></tr></thead><tbody>' +
      rows.join('') + '</tbody></table>' : empty('No current applications in your view.'),
  );
  return '<div class="focus-dashboard">' + heading + agenda + workQueue +
    '<section class="focus-cases"><div class="focus-case-head"><h2>Admissions</h2>' +
    goBtn('Open applications →', 'applications') + '</div>' + totals +
    '<div class="focus-overview">' + register +
    panel('Admissions pipeline', '<p class="focus-caption">Current stage for applications in your view</p>' + bars) +
    '</div></section></div>';
}
