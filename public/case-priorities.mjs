import {archivedWork,TERMINAL} from './enterprise.mjs';
import {applicationFollowupClock} from './workflow.mjs';
import {E} from './visual-charts.mjs';

const normal=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
export function matchingSubmission(apps,app,fields){
 const values=['school','course','intake','intakeYear'].map(k=>normal(fields[k]||app[k]));
 if(values.some(x=>!x))return;
 return apps.find(row=>row.id!==app.id&&row.leadId===app.leadId&&!archivedWork(row)&&!TERMINAL.includes(row.status)&&
 (row.submittedAt||row.status==='Application submitted')&&['school','course','intake','intakeYear'].every((k,i)=>normal(row[k])===values[i]));
}

// The caller supplies only cases visible to this actor. No workflow or visa status changes here.
export function casePriorities(apps,leads,now=Date.now()){
 const items=[];
 for(const app of apps){
  const lead=leads.get(app.leadId);
  if(!lead||archivedWork(lead)||archivedWork(app)||app.visaId||TERMINAL.includes(app.status))continue;
  const clock=applicationFollowupClock(app,lead,app.lastFollowUpAt||app.updatedAt||app.createdAt,5);
  let task,rank=3;
  if(clock.due<=now+86400000){
   const overdue=clock.due<=now;
   task=overdue?'Follow-up overdue':'Follow up within 24 hours';
   rank=overdue?0:1;
  }else if(app.status==='Application submitted'&&!clock.scheduled){task='Set a follow-up date';rank=2;}
  else if(app.status==='Deposit paid'&&['uk','united kingdom'].includes(normal(app.country||lead.country)))task='Check deposit evidence and CAS requirements';
  else if(['Offer received C','Offer received UC'].includes(app.status))task='Review offer and next steps';
  if(task)items.push({app,lead,task,rank,due:clock.due});
 }
 return items.sort((a,b)=>a.rank-b.rank||a.due-b.due);
}
export function priorityPanel(apps,leads){
 const items=casePriorities(apps,leads);
 if(!items.length)return '';
 const row=({app,lead,task})=>`<p><button type="button" class="linkbtn" data-act="app" data-id="${E(app.id)}">${E(lead.name)} · ${E(app.school||lead.school||'Application')}</button> — ${E(task)}</p>`;
 return `<details class="panel"><summary>Applications needing attention (${items.length}) · ${items.filter(i=>i.rank===0).length} overdue</summary>${items.slice(0,20).map(row).join('')}${items.length>20?'<p>Showing the first 20 in priority order.</p>':''}</details>`;
}
