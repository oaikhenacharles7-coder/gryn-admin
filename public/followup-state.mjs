// Keep history intact. A student-level follow-up has no application status.
export function followupState(applications=[], now=Date.now()) {
  const closed=new Map();
  for(const app of applications){
    const status=String(app.status||'').trim().toLowerCase();
    if(app.id && ['rejected','cancelled','canceled'].includes(status))
      closed.set(app.id,status==='rejected'?'Rejected':'Cancelled');
  }
  const open=f=>f.status!=='Completed' && !closed.has(f.appId);
  const overdue=f=>open(f) && Date.parse(f.dueAt)<now;
  const reason=id=>closed.has(id)?'Closed · Application '+closed.get(id).toLowerCase():'';
  const label=f=>f.status==='Completed'?f.status:reason(f.appId)||f.status;
  return {open,overdue,label,reason};
}
