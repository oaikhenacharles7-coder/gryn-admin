import {followupState} from './followup-state.mjs';
import {admissionsOverview} from './admissions-overview.mjs?v=dashboardstate1231';
import {periodBounds,lagosDay} from './dashboard-summary.mjs';
import {E} from './visual-charts.mjs';

const historical = row => row.historical === true || String(row.id).startsWith('hist26-');
const inside = (date, bounds) => Date.parse(date) >= bounds.from && Date.parse(date) < bounds.to;

export function executiveDashboard({state, actor, metrics, allowed, period, day}, now = Date.now()) {
  const owner = state.staff.find(person => person.id === actor);
  if (!['Owner','Operations'].includes(owner?.accessRole)) return '';
  const bounds = periodBounds(period, day);
  const leads = new Map(metrics.leads.map(lead => [lead.id, lead]));
  const staff = new Map(state.staff.map(person => [person.id, person.name]));
  const leadRow = lead => [lead.name, staff.get(lead.staffId) || 'Unassigned', 'lead', lead.id];
  const appRow = app => [leads.get(app.leadId)?.name, [app.school || leads.get(app.leadId)?.school, app.status].filter(Boolean).join(' · '), 'app', app.id];
  const periodLeads = metrics.leads.filter(lead => !historical(lead) && inside(lead.createdAt, bounds));
  const submitted = metrics.apps.filter(app => inside(app.submittedAt, bounds));
  const applicants = new Set(submitted.map(app => app.leadId));
  const leadCohort = new Set(periodLeads.map(lead => lead.id));
  const cohortApplicants = new Set(metrics.apps.filter(app => leadCohort.has(app.leadId) && Date.parse(app.submittedAt) <= now && Date.parse(app.submittedAt) >= Date.parse(leads.get(app.leadId).createdAt)).map(app => app.leadId));
  function records(title, rows, note, value = rows.length) {
    return `<details class="panel" data-dashboard-section="executive:${E(title)}"><summary><strong>${E(title)}<span class="metric-separator"> · </span><span class="metric-value">${E(value)}</span></strong></summary><p class="hint">${E(note)}</p>${rows.map(([name, detail, action, id]) => `<div class="issueitem"><strong>${E(name || 'Name unavailable')}</strong> · ${E(detail)} ${action ? `<button type="button" class="secondary smallbtn" data-act="${E(action)}" data-id="${E(id)}">Open record</button>` : ''}</div>`).join('') || '<p>No matching records.</p>'}</details>`;
  }
  const attention = [], performance = [];
  let overdueRows=[];
  if (allowed.includes('leads')) {
    const {overdue}=followupState(state.applications||metrics.apps,now);
    const followups = metrics.leads.filter(l=>!historical(l)).flatMap(lead => (lead.caseFollowups || [])
      .filter(overdue)
      .map(followup => [
        lead.name, (staff.get(followup.assignedTo) || 'Unassigned') + ' · due ' + lagosDay(new Date(followup.dueAt)),
        'lead', lead.id
      ]));
    overdueRows=followups.map(([name,detail,,id])=>({name,detail,id}));
    attention.push(records('Overdue student follow-ups', followups, 'High priority · open follow-ups with a recorded deadline. Open the student record to review or complete the action.'));
    attention.push(records('Unassigned leads', metrics.leads.filter(lead => !historical(lead) && !staff.has(lead.staffId)).map(leadRow), 'Medium priority · review ownership, for current cases.'));
    performance.push(records('New leads received', periodLeads.map(leadRow), 'Live entries by date received. Historical imports are excluded from new intake.'));
  }
  if (allowed.includes('tasks') && Array.isArray(state.tasks)) {
    const due = state.tasks.filter(task => !task.done && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate || task.day) && (task.dueDate || task.day) < lagosDay(new Date(now)));
    attention.push(records('Overdue staff tasks', due.map(task => [task.text, (staff.get(task.staffId) || 'Unassigned') + ' · due ' + (task.dueDate || task.day)]), 'High priority · open responsibilities past their recorded Lagos due date. Complete the task in Daily Tasks.'));
  }
  if (allowed.includes('applications')) {
    performance.push(records('Applications submitted', submitted.map(appRow), 'Dated submissions during the selected period, including applications from earlier lead cohorts.'));
    if (allowed.includes('leads')) {
      performance.push(records('Students with submissions', metrics.leads.filter(lead => applicants.has(lead.id)).map(leadRow), 'Each student with a dated submission during the period counts once.'));
      performance.push(records('New lead cohort with a recorded submission', periodLeads.filter(lead => cohortApplicants.has(lead.id)).map(leadRow), 'Of the new leads received in this period, those with a dated submission by today. Applications without a submission date cannot establish conversion.', periodLeads.length ? cohortApplicants.size + ' / ' + periodLeads.length : 'No cohort'));
    }
    performance.push(records('Historical applications without a submission date', metrics.apps.filter(app => historical(app) && !Number.isFinite(Date.parse(app.submittedAt))).map(appRow), 'Data quality across all intakes. These applications remain available in the register and are excluded from dated submission totals.'));
  }
  if(allowed.includes('applications')){
    for(const [title,key] of [['Destinations','country'],['Assigned officers','staff'],['Agents and referrals','agent']]){
      const totals=new Map();for(const app of submitted){const l=leads.get(app.leadId);const name=key==='country'?(app.country||l?.country):key==='staff'?staff.get(l?.admissionId||l?.staffId):state.referrals?.find(r=>r.id===l?.referralId)?.name;
       const group=name||(key==='agent'?'Direct / unattributed':'Unassigned');totals.set(group,1+(totals.get(group)||0));}
      performance.push(records(title,[...totals].sort((a,b)=>b[1]-a[1]).map(([name,count])=>[name,count+' submitted']), 'Recorded submissions during the selected period.',submitted.length));
    }
    const length=bounds.to-bounds.from;
    if(now>=bounds.from+86400000&&now<bounds.to&&submitted.length){
     const elapsed=Math.max(1,now-bounds.from);performance.push(records('Projected submissions by period end',[], 'At the current submission rate, assuming the pace holds. Based on '+submitted.length+' dated submissions so far.',Math.round(submitted.length*length/elapsed)));
    }
  }
  return `<section class="visual-dashboard">${admissionsOverview(state,metrics.apps,submitted,leads,overdueRows,allowed,actor)}<h2>Critical Management Attention</h2><p>Current workload as of ${E(lagosDay(new Date(now)))} · Lagos</p><div class="executive-metrics">${attention.join('')}</div><h2>Organisation Performance</h2><div class="visual-filters"><label>Reporting period<select id="visualPeriod">${['day','week','month','year'].map(key => `<option value="${key}" ${period === key ? 'selected' : ''}>${key}</option>`).join('')}</select></label><label>Date in period<input type="date" id="visualDate" value="${E(day)}"></label></div><p>${E(bounds.label)} · Lagos</p><div class="executive-metrics">${performance.join('')}</div><p class="hint">Student PROFILE indicators await the approved assessment framework.</p></section>`;
}
