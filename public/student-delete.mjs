// Compare the case the operator reviewed before retrying a workspace version conflict.
function snapshot(s, id) {
  const selected = s.leads.find(x => x.id === id);
  if (!selected) return null;
  const account = selected.studentAccountId;
  const leads = s.leads.filter(l => l.id === id || (account && l.studentAccountId === account));
  const ids = new Set(leads.map(l => l.id));
  const apps = s.applications.filter(a => ids.has(a.leadId));
  const appIds = new Set(apps.map(a => a.id));
  const linked = x => ids.has(x.leadId) || appIds.has(x.appId);
  return JSON.stringify([leads, apps, (s.visas || []).filter(linked), (s.payments || []).filter(linked),
    (s.conversations || []).filter(x => linked(x) || (account && x.participants?.includes(account))),
    (s.referrals || []).filter(x => x.id === account), (s.qualityReviews || []).filter(linked)]);
}

export async function changeStudentRecord(body, state, actor, request = fetch) {
  async function send(version) {
    return request('/api/gryn/student-records', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({...body,version}),
    });
  }
  let response = await send(body.version);
  if (response.status === 409 && body.action === 'deleteStudent') {
    const fresh = await request('/api/gryn/state?sync=1', {cache:'no-store'});
    if (!fresh.ok) throw Error('Refresh and review the student before retrying.');
    const latest = await fresh.json();
    const seen = snapshot(state,body.leadId);
    if (!seen || latest.actor !== actor || !latest.state || snapshot(latest.state,body.leadId) !== seen)
      throw Error('This student record changed. Refresh and check the case before deleting.');
    response = await send(latest.version);
  }
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Student record update failed.');
  if (body.action === 'deleteStudent' && data.state.leads.some(l => l.id === body.leadId))
    throw Error('Student is still active. Refresh to review the case.');
  return data;
}
