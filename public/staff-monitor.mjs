import {lagosDay,periodRange,workTotal,duration} from './time-summary.mjs';
import {exportReport} from './report-export.mjs';

export function presenceLabel(state,id,now=Date.now()){
  const member=state.staff.find(u=>u.id===id),report=state.workReport;
  if(!member||member.loggedOut||member.frozen||['suspend','freeze','archive','remove','end'].includes(member.monitorAccess?.kind))return 'Offline';
  const live=report?.liveSessions;
  const session=live?.[id],clock=now+(report?.clockOffset||0);
  if(live&&report.receivedAt&&now-report.receivedAt>120000)return 'Connection unknown';
  const start=session?.started||state.loginStarts?.[id];
  const end=session?.expires||state.timerEnds?.[id];
  if(live&&!session||!start||end<=clock)return 'Offline';
  const ping=state.presence?.[id];
  now=clock;
  if(ping?.seen && ping.seen>=start){
    const age=now-ping.seen;
    if(age>180000)return 'Offline';
    if(age>75000)return 'Reconnecting';
    if(ping.mode==='Away')return 'Away';
    return !ping.interaction||now-ping.interaction>=300000?'Idle':now-ping.interaction>60000?'Online':'Active';
  }
  const last=Date.parse(state.presence?.[id]?.at);
  if(live||!Number.isFinite(last)||last<start)return 'Awaiting activity';
  // Legacy presence has no heartbeat, so it cannot prove a long-lived connection.
  return now-last<300000?'Active':now-last<=300000?'Idle':'Connection unknown';
}

export const connectedStatus=status=>['Active','Online','Idle','Away'].includes(status);
export function linkedMonitorLeads(s,id){
 return (s.leads||[]).filter(l=>[l.staffId,l.relationshipId,l.admissionId,l.marketingId,l.createdByStaffId].includes(id));
}
export function staffSummary(state,id,period,date,now=Date.now()){
  const [start,end]=periodRange(date,period);
  const within=value=>{const at=typeof value==="number"?value:Date.parse(value);return at>=start&&at<end;};
  const report=state.workReport||{};
  const loaded=report.key===period+date;
  const mail=loaded?(report.mail||[]).filter(x=>x.actor===id&&within(x.at)).map(x=>({actorId:id,at:new Date(x.at).toISOString(),action:x.kind,kind:'mail'})):[];
  const minutes=Object.fromEntries((loaded?report.minutes||[]:[]).filter(x=>x.actor===id).map(x=>[x.mode,x.n]));
  const reviews=(state.audit||[]).filter(x=>x.actorId===id&&within(x.at)&&/^Reviewed (unattended application|unattended lead|live issue)$/.test(x.action));
  const completed=new Map((report.completions||[]).map(x=>[x.task,x]));
  const history=[...(state.audit||[])].filter(x=>['Completed daily task','Reopened daily task'].includes(x.action)).sort((a,b)=>a.at.localeCompare(b.at));
  for(const e of history){
    if(e.action==='Reopened daily task')completed.delete(e.recordId);
    else completed.set(e.recordId,{actor:e.actorId,completed:e.at});
  }
  const finished=state.tasks.filter(t=>{
    if(!t.done)return false;
    const row=completed.get(t.id);
    return (t.completedBy||t.doneBy||row?.actor)===id && within(t.completedAt||t.doneAt||row?.completed);
  });
  const events=(state.activityLog||[]).filter(x=>x.actorId===id&&within(x.at)).concat(mail,reviews);
  const submitted=state.applications.filter(a=>a.submittedBy===id&&within(a.submittedAt)).length;
  const tasks=state.tasks.filter(t=>t.staffId===id&&t.day>=lagosDay(start)&&t.day<lagosDay(end));
  return {time:duration(workTotal(state,id,period,date,now)),events,submitted,open:tasks.filter(t=>!t.done).length,done:tasks.filter(t=>t.done).length,completedInPeriod:finished.length,mail,minutes,loaded,reviews,dueDone:tasks.filter(t=>t.done).length};
}

export function downloadStaffReport(state,people,period,date,format="csv"){
  const rows=people.map(u=>{
    const r=staffSummary(state,u.id,period,date);
    return [u.name,u.accessRole,period,date,r.time,r.submitted,r.completedInPeriod,r.open,r.events.length,presenceLabel(state,u.id),r.dueDone,r.reviews.length,...(r.loaded?[r.mail.filter(x=>x.action==="Email opened").length,r.mail.length,r.minutes.Active||0,r.minutes.Idle||0,r.minutes.Away||0,...["Email sent","Email reply sent","Email forwarded","Email handled","Attachment preview opened","Attachment download requested"].map(k=>r.mail.filter(x=>x.action===k||k==='Email sent'&&x.action==='Email reply sent').length)]:Array(11).fill(""))];
  });
  const headers=['Staff','Role','Period','Reference date (Lagos)','Signed-in time','Applications submitted','Completed by staff in period','Open tasks due','Recorded events','Presence at export','Assigned tasks done by due period','Reviews','Emails opened','Mail events','Active sampled minutes','Idle sampled minutes','Away sampled minutes','Emails sent incl. replies and forwards','Replies','Forwards','Handled','Attachment previews','Download requests'];
  const title='Staff activity '+period+' '+date;
  if(format==='pdf')return exportReport(format,title,['Staff','Metric','Value'],rows.flatMap(row=>headers.slice(1).map((h,i)=>[row[0],h,row[i+1]])));
  return exportReport(format,title,headers,rows);
}
