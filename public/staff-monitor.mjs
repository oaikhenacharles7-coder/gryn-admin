import {lagosDay,periodRange,workTotal,duration} from './time-summary.mjs';
import {exportReport} from './report-export.mjs';

// Online is the signed-in group. Connection confidence is separate from work
// activity, so a temporarily missing heartbeat never invents active minutes.
export function presenceDetails(state,id,now=Date.now()){
 const member=state.staff.find(u=>u.id===id),report=state.workReport;
 const ended={status:'Offline',connection:'ended',note:'No current authenticated session'};
 if(!member||member.frozen||['suspend','freeze','archive','remove','end'].includes(member.monitorAccess?.kind))return ended;
 const live=report?.liveSessions,received=report?.receivedAt;
 const fresh=!!live&&Number.isFinite(received)&&now-received<=120000;
 const clock=now+(report?.clockOffset||0),session=live?.[id];
 if(!session){
   if(fresh||member.loggedOut)return ended;
   return {status:'Checking status',connection:'unavailable',note:'Waiting for session verification'};
 }
 if(session.expires<=clock||member.loggedOut&&!fresh)return ended;
 if(!fresh)return {status:'Online',connection:'delayed',note:'Last verified session still valid; connection refresh delayed'};
 const ping=state.presence?.[id],start=session.started;
 if(!Number.isFinite(ping?.seen)||ping.seen<start)return {status:'Online',connection:'awaiting',note:'Signed in; awaiting first connection confirmation'};
 const age=Math.max(0,clock-ping.seen);
 if(age>75000)return {status:'Online',connection:'delayed',note:'Signed in; recent connection not confirmed'};
 const interaction=ping.interaction>=start?ping.interaction:0;
 const status=ping.mode==='Away'?'Away':!interaction||clock-interaction>=300000?'Idle':clock-interaction>60000?'Online':'Active';
 return {status,connection:'confirmed',note:'Recent server contact confirmed'};
}
export const presenceLabel=(state,id,now=Date.now())=>presenceDetails(state,id,now).status;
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
    const r=staffSummary(state,u.id,period,date),presence=presenceDetails(state,u.id),seen=state.presence?.[u.id]?.seen;
    return [u.name,u.accessRole,period,date,r.time,r.submitted,r.completedInPeriod,r.open,r.events.length,presence.status,r.dueDone,r.reviews.length,...(r.loaded?[r.mail.filter(x=>x.action==="Email opened").length,r.mail.length,r.minutes.Active||0,r.minutes.Idle||0,r.minutes.Away||0,...["Email sent","Email reply sent","Email forwarded","Email handled","Attachment preview opened","Attachment download requested"].map(k=>r.mail.filter(x=>x.action===k||k==='Email sent'&&x.action==='Email reply sent').length)]:Array(11).fill("")),presence.note,Number.isFinite(seen)?new Date(seen).toISOString():""];
  });
  const headers=['Staff','Role','Period','Reference date (Lagos)','Signed-in time','Applications submitted','Completed by staff in period','Open tasks due','Recorded events','Presence at export','Assigned tasks done by due period','Reviews','Emails opened','Mail events','Active sampled minutes','Idle sampled minutes','Away sampled minutes','Emails sent incl. replies and forwards','Replies','Forwards','Handled','Attachment previews','Download requests','Connection confirmation','Last server contact (UTC)'];
  const title='Staff activity '+period+' '+date;
  if(format==='pdf')return exportReport(format,title,['Staff','Metric','Value'],rows.flatMap(row=>headers.slice(1).map((h,i)=>[row[0],h,row[i+1]])));
  return exportReport(format,title,headers,rows);
}
