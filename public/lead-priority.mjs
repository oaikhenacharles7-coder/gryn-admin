import { archivedWork } from './enterprise.mjs';

// The creating officer or automatic social-inbox owner is not a handoff.
// Operate only on the caller's visible, filtered rows. Never reorder shared state.
export function leadQueue(visible, applications) {
  const worked = new Set();
  const progressed = row => row.status && !['In review','New','New lead'].includes(row.status);
  for (const app of applications) {
    if (app.proceededAt || app.lastWorkedAt || app.lastFollowUpAt || app.submittedAt ||
        app.applicationAssignedBy || app.assignedAt || progressed(app)) worked.add(app.leadId);
  }
  const fresh = [], register = [];
  for (const lead of visible) {
    const handled = archivedWork(lead) || lead.attendedAt || lead.assignedAt ||
      lead.applicationAssignedBy || (lead.relationshipId && lead.relationshipId === lead.staffId) ||
      lead.caseFollowups?.length || progressed(lead) || worked.has(lead.id);
    (handled ? register : fresh).push(lead);
  }
  const time = l => (typeof l.createdAt === 'number' ? l.createdAt : Date.parse(l.createdAt)) || 0;
  fresh.sort((a,b) => time(b)-time(a));
  return {rows:fresh.concat(register), count:fresh.length};
}
