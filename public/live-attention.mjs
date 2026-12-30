import { archivedWork, audit, canEdit, TERMINAL, who } from './enterprise.mjs';
import {approvalCurrent,snapshotMatches} from './workflow-policy.mjs';
import {applicationFollowupClock} from './workflow.mjs';
import { button, esc, empty } from './view-controls.mjs';

const reviewed = 'Reviewed live issue';
export function liveAttention(state, actor, metrics) {
  const leads = metrics.leads.filter(l => !archivedWork(l));
  const byId = new Map((metrics.caseLeads||leads).filter(l=>!archivedWork(l)).map(l => [l.id,l]));
  const active=metrics.pendingCases.filter(a=>byId.has(a.leadId)&&!archivedWork(a)&&![...TERMINAL,'Defer','Deferred'].includes(a.status));
  const stage=new Map(active.map(a=>[a.id,(state.visas||[]).find(v=>v.appId===a.id)]));
  const editable=a=>!a.visaId||stage.get(a.id)?canEdit(state,actor,stage.get(a.id)?'visa':'applications',byId.get(a.leadId)):false;
  const cases = active.filter(a => !a.lastWorkedAt && editable(a));
  const deadline=new Map(), now=Date.now();
  for(const a of active){
    const l=byId.get(a.leadId),v=stage.get(a.id);
    if(v&&[...TERMINAL,'Defer','Deferred'].includes(v.status))continue;
    const scheduled=(l.caseFollowups||[]).filter(f=>f.appId===a.id&&f.status!=='Completed'&&Number.isFinite(Date.parse(f.dueAt))).sort((x,y)=>Date.parse(x.dueAt)-Date.parse(y.dueAt))[0];
    const clock=scheduled?{due:Date.parse(scheduled.dueAt),followupId:scheduled.id}:applicationFollowupClock({...a,status:v?.status||a.status},l,a.lastFollowUpAt||a.updatedAt||a.createdAt,5);
    if(clock.due<now)deadline.set(a.id,{...clock,editable:editable(a)});
  }
  const followups=active.filter(a=>deadline.has(a.id));
  const review=active.filter(a=>a.status==='In review'&&!stage.get(a.id)&&a.complianceReviewRequest?.status==='Pending'&&a.complianceReviewRequest.reviewers?.includes(actor)&&snapshotMatches(state,a,null,a.complianceReviewRequest.snapshot)&&!approvalCurrent(state,a));
  const pending=active.filter(a=>cases.includes(a)||deadline.has(a.id)||review.includes(a));
  const leadership = ['Owner', 'Operations'].includes(who(state, actor)?.accessRole);
  const team = new Set(state.staff.filter(u => u.managerId === actor).map(u => u.id));
  const issues = state.issues.filter(i => !i.resolvedAt &&
    (leadership || i.staffId === actor || team.has(i.staffId)));
  const viewed = new Map();
  for (const entry of state.audit || []) {
    if (entry.actorId === actor && entry.action === reviewed && entry.at > (viewed.get(entry.recordId) || ''))
      viewed.set(entry.recordId, entry.at);
  }
  return {
    leads: leads.filter(l => !l.attendedAt),
    pending, cases, followups, byId, issues, deadline, stage, review,
    unseen: issues.filter(i => !viewed.has(i.id) || (i.updatedAt || i.createdAt) > viewed.get(i.id)),
  };
}

export function attentionList(queue, kind, staffName) {
  return queue[kind].map(record => {
    const lead = ['pending','cases','followups'].includes(kind) ? queue.byId.get(record.leadId) : record;
    const title = ['pending','cases','followups'].includes(kind) ? [lead.name, record.school || lead.school, record.course].filter(Boolean).join(' · ')
      : kind === 'leads' ? record.name : record.title;
    const action = kind === 'leads' ? 'reviewLead' : ['pending','cases','followups'].includes(kind) ? 'openAttentionCase' : 'reviewIssue';
    const caseRow=['pending','cases','followups'].includes(kind), due=caseRow&&queue.deadline.get(record.id);
    const reasons=caseRow?[queue.cases.includes(record)?'Not yet reviewed':'',queue.review.includes(record)?'Compliance review requested: review saved documents and approve or return':'',due?'Follow-up overdue since '+new Date(due.due).toLocaleDateString('en-GB',{timeZone:'Africa/Lagos'}):''].filter(Boolean):[];
    return `<div class="issueitem">${button(caseRow?'Open case':'Open', action, record.id)}
      <strong>${esc(title)}</strong> <small>${esc(staffName(lead.staffId))}${caseRow?' · '+esc(queue.stage.get(record.id)?.status||record.status||'Pending'):''}</small>
      ${reasons.length?'<p><strong>Action required:</strong> '+esc(reasons.join(' · '))+'</p>':''}
      ${due?.editable?button(due.followupId?'Complete follow-up':'Record follow-up','attentionFollowup',record.id):''}</div>`;
  }).join('') || empty('No items awaiting review.');
}

export function reviewItem(state, actor, queue, kind, id, open) {
  const record = queue[kind].find(item => item.id === id);
  if (!record) throw Error('This item is no longer in your queue. Reopen the live feed.');
  const lead = kind === 'cases' ? queue.byId.get(record.leadId) : record;
  open(record);
  if (kind === 'issues') {
    if (!queue.unseen.includes(record)) return false;
    audit(state, actor, reviewed, id);
  } else {
    const isCase = kind === 'cases';
    if (!canEdit(state, actor, isCase ? (queue.stage.get(id)?'visa':'applications') : 'leads', lead)) return false;
    const now = new Date().toISOString();
    if (isCase) record.lastWorkedAt = now;
    lead.attendedAt ||= now;
    audit(state, actor, isCase ? 'Reviewed unattended application' : 'Reviewed unattended lead', id);
  }
  return true;
}
