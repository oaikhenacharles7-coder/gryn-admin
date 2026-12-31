import { goBtn, panel, table, button, empty, esc } from './view-controls.mjs';
import { pages, metrics, who, taskDay } from './enterprise.mjs';
import { dashboardSummary } from './dashboard-summary.mjs';
import { visualDashboard } from './visual-dashboard.mjs?v=dashboardstate1231';
import { stageOverview } from './operational-summary.mjs';
import { focusDashboard } from './focus-dashboard.mjs';
import { liveAttention } from './live-attention.mjs';
export function dashboardPage({
  state,
  actor,
  dashboardPeriod,
  dashboardDate,
  addon,
  ops,
  me,
  isLeadership,
  isHR,
  leadTable,
  myNotices,
  staffName,
  focus,
  queue: requestedQueue,
}) {
  const role = me().accessRole,
    m = metrics(state, actor);
  // The workspace passes its feature gate, not an attention record. Resolve it
  // using the same scoped metrics as the dashboard; never dereference booleans.
  const queue = requestedQueue === true ? liveAttention(state, actor, m) : (requestedQueue && typeof requestedQueue === 'object' ? requestedQueue : undefined);
  const duties = {
    Owner: 'Organisation-wide visibility. Clear decisions. Final authorisation.',
    Operations: 'Keep the team moving, balance workloads and catch delays early.',
    Management: 'Support your people with clear records, reviews and approvals.',
    'Relationship Management': 'Guide your team from the first lead to successful enrolment.',
    'Admission Team': 'Turn today’s priorities into progress for your students.',
    'Marketing Team': 'Build meaningful leads and connect them to the right team.',
  };
  const direct = role==='Relationship Management' ? state.staff.filter(u=>u.managerId===actor&&u.id!==actor) : [];
  const team = direct.length ? panel('My team',direct.map(member=>{
    const ids=new Set(state.visas.filter(v=>v.assigneeId===member.id).map(v=>v.leadId));
    const records=m.leads.filter(l=>[l.staffId,l.admissionId,l.marketingId,l.relationshipId].includes(member.id)||ids.has(l.id));
    const linked=new Set(records.map(l=>l.id));
    const apps=m.apps.filter(a=>linked.has(a.leadId)).length;
    const open=state.tasks.filter(t=>t.staffId===member.id&&!t.done).length;
    return `<details class="team-work" data-dashboard-section="team:${esc(member.id)}"><summary style="cursor:pointer;padding:12px 0"><strong>${esc(member.name)}</strong> · ${records.length} leads · ${apps} applications · ${open} open tasks</summary>${goBtn('Team tasks','tasks')}${records.length?records.map(l=>`<div class="issueitem">${esc(l.name)} ${button('Student 360°','student360',l.id,'secondary smallbtn')}</div>`).join(''):empty('No linked cases.')}</details>`;
  }).join('')+'<p class="hint">Shared cases appear under each assigned team member. Dashboard totals count them once.</p>') : '';
  const front = focus ? focusDashboard({ metrics:m, name:me().name, queue, allowed:pages(state,actor), tasks:state.tasks, actor }) : '';
  const original = `<div class="dashboard-home">${visualDashboard({ state, actor, period: dashboardPeriod, day: dashboardDate, metrics: m, allowed: pages(state, actor) })}<div class="columns dashboard-columns"><div class="dashboard-work">${addon.tasksPanel()}${role === 'Management' ? '' : panel('Recent leads', leadTable(m.leads.slice(0, 5)), goBtn('View register →', 'leads'))}${role === 'Management' ? '' : stageOverview(m.apps)}${panel('Latest activity', auditTable(state.audit.filter((a) => isLeadership() || a.actorId === actor || (isHR() && ['Staff', 'HR', 'appraisal', 'query', 'disbursement'].some((k) => a.action.toLowerCase().includes(k.toLowerCase())))).slice(0, 8)))}</div><div class="dashboard-sidebar">${ops.newsPanel()}${role === 'Owner' ? '' : panel('Attention desk', `<button type="button" data-act="attention" data-id="cases">Open cases requiring attention</button><div class="step"><span class="stepnum">${queue?.followups?.length??m.overdue}</span><div><strong>Follow-ups overdue</strong><button type="button" data-act="attention" data-id="followups">Open overdue cases</button><small>Submitted applications use their recorded follow-up deadlines. Other active stages use the five-day default.</small></div></div><div class="step"><span class="stepnum">${myNotices().length}</span><div><strong>Mandatory messages</strong><small>Owner messages require acknowledgement.</small></div></div><div class="inline-actions">${button('Log an issue', 'newIssue')}</div>`)}${panel(
    'Overdue tasks',
    state.tasks
      .filter(
        (t) =>
          !t.done &&
          t.day < taskDay() &&
          (isLeadership() || t.staffId === actor || who(state, t.staffId)?.managerId === actor),
      )
      .map(
        (t) =>
          `<div class="issueitem"><strong>${esc(t.text)}</strong><small>${esc(staffName(t.staffId))} · ${esc(t.day)}</small>${goBtn('Open tasks', 'tasks')}</div>`,
      )
      .join('') || empty('No overdue tasks.'),
  )}${panel(
    'Unresolved issues',
    state.issues
      .filter(
        (i) =>
          !i.resolvedAt && (isLeadership() || i.staffId === actor || who(state, i.staffId)?.managerId === actor),
      )
      .map(
        (i) =>
          `<div class="issueitem"><strong>${esc(i.title)}</strong><p>${esc(i.notes)}</p>${button('Resolve issue', 'resolveIssue', i.id)}</div>`,
      )
      .join('') || empty('No unresolved issues in this view.'),
  )}${panel('Your role focus', `<p class="section-source">${duties[role]}<br>Reports and records are scoped to your role. Your account opens only its assigned platform.</p>`)}</div></div><div class="dashboard-outcomes">${performancePanel()}</div></div>`;
  return focus
    ? front + team + '<details class="panel focus-more" data-dashboard-section="reports"><summary>Dashboard reports and activity</summary><div>' + original + '</div></details>'
    : team + original;
  function auditTable(rows) {
    return table(
      ['When', 'Staff', 'Activity'],
      rows.map((a) => [new Date(a.at).toLocaleString(), esc(staffName(a.actorId)), esc(a.action)]),
    );
  }
  function performancePanel() {
    const d = dashboardSummary(state, dashboardPeriod, dashboardDate);
    const groups = [
      ['Countries most applied to', d.countries, false],
      ['Universities most applied to', d.universities, false],
      ['Top performing staff', d.staff, true],
      ['Top performing agents', d.agents, true],
    ];
    return panel(
      'Application insights',
      `<div class="inline-actions"><label>Period <select id="dashboardPeriod">${[
        ['day', 'Day'],
        ['week', 'Week'],
        ['month', 'Month'],
        ['year', 'Year'],
      ]
        .map(([v, l]) => `<option value="${v}" ${v === dashboardPeriod ? 'selected' : ''}>${l}</option>`)
        .join(
          '',
        )}</select></label><label>Date in period <input id="dashboardDate" type="date" value="${dashboardDate}"></label></div><p class="hint">${esc(d.label)} · Lagos time · ${d.total} applications created in this period. Includes only records you can access. Each application counts separately, including multiple applications for one student.</p><div class="staff-performance">${groups
        .map(([title, rows, performance]) => {
          const max = Math.max(1, ...rows.map((r) => r.count));
          return `<section><h3>${title}</h3>${rows.map((r, i) => `<div><strong>${i + 1}. ${esc(r.name)}</strong><small> · ${r.count} application${r.count === 1 ? '' : 's'}${performance ? ` · ${r.enrolled} enrolled · ${r.offers} offers · ${r.submitted} submitted` : ''}</small><div class="performance-bar" title="${r.count} applications"><i style="width:${Math.round((r.count / max) * 100)}%"></i></div></div>`).join('') || empty('No applications in this period.')}</section>`;
        })
        .join('')}</div>`,
    );
  }
}
