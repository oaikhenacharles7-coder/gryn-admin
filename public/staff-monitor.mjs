import {lagosDay,periodRange,workTotal,duration} from './time-summary.mjs';
import {exportReport} from './report-export.mjs';

export function presenceLabel(state,id,now=Date.now()){
  const member=state.staff.find(u=>u.id===id);
  if(!state.loginStarts?.[id]||member?.loggedOut||member?.frozen||state.timerEnds?.[id]<=now)return 'Offline';
  if(state.away?.[id])return 'Away';
  const last=Date.parse(state.presence?.[id]?.at);
  if(!Number.isFinite(last)||last<state.loginStarts[id])return 'Awaiting activity';
  return now-last<300000?'Active':'Idle';
}

export function staffSummary(state,id,period,date,now=Date.now()){
  const [start,end]=periodRange(date,period);
  const within=value=>{const at=Date.parse(value);return at>=start&&at<end;};
  const events=(state.activityLog||[]).filter(x=>x.actorId===id&&within(x.at));
  const submitted=state.applications.filter(a=>a.submittedBy===id&&within(a.submittedAt)).length;
  const tasks=state.tasks.filter(t=>t.staffId===id&&t.day>=lagosDay(start)&&t.day<lagosDay(end));
  return {time:duration(workTotal(state,id,period,date,now)),events,submitted,open:tasks.filter(t=>!t.done).length,done:tasks.filter(t=>t.done).length};
}

export function downloadStaffReport(state,people,period,date){
  const rows=people.map(u=>{
    const r=staffSummary(state,u.id,period,date);
    return [u.name,u.accessRole,period,date,r.time,r.submitted,r.done,r.open,r.events.length,presenceLabel(state,u.id)];
  });
  return exportReport('csv','Staff activity '+period+' '+date,['Staff','Role','Period','Reference date (Lagos)','Work time','Applications submitted','Completed tasks due','Open tasks due','Recorded events','Presence at export'],rows);
}
