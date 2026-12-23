import { archivedWork, audit, canEdit, TERMINAL, who } from './enterprise.mjs';
import {applicationFollowupClock} from './workflow.mjs';
import { button, esc, empty } from './view-controls.mjs';

const reviewed = 'Reviewed live issue';
export function liveAttention(state, actor, metrics) {
  const leads = metrics.leads.filter(l => !archivedWork(l));
  const byId = new Map(leads.map(l => [l.id, l]));
  const pending=metrics.pendingCases;
  const cases = pending.filter(a => !a.lastWorkedAt);
  const followups=metrics.apps.filter(a=>byId.has(a.leadId)&&!archivedWork(a)&&!TERMINAL.includes(a.status)&&applicationFollowupClock(a,byId.get(a.leadId),a.lastFollowUpAt||a.updatedAt||a.createdAt,5).due<Date.now());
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
    pending, cases, followups, byId, issues,
    unseen: issues.filter(i => !viewed.has(i.id) || (i.updatedAt || i.createdAt) > viewed.get(i.id)),
  };
}

export function attentionList(queue, kind, staffName) {
  return queue[kind].map(record => {
    const lead = ['pending','cases','followups'].includes(kind) ? queue.byId.get(record.leadId) : record;
    const title = ['pending','cases','followups'].includes(kind) ? [lead.name, record.school || lead.school, record.course].filter(Boolean).join(' · ')
      : kind === 'leads' ? record.name : record.title;
    const action = kind === 'leads' ? 'reviewLead' : ['pending','cases','followups'].includes(kind) ? 'openAttentionCase' : 'reviewIssue';
    return `<div class="issueitem">${button('Open', action, record.id)}
      <strong>${esc(title)}</strong> <small>${esc(staffName(lead.staffId))}${kind==='pending'?' · '+esc(record.status||'Pending'):''}</small></div>`;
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
    if (!canEdit(state, actor, isCase ? 'applications' : 'leads', lead)) return false;
    const now = new Date().toISOString();
    if (isCase) record.lastWorkedAt = now;
    lead.attendedAt ||= now;
    audit(state, actor, isCase ? 'Reviewed unattended application' : 'Reviewed unattended lead', id);
  }
  return true;
}
