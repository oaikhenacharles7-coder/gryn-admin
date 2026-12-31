import {pendingAllocations} from './student-allocation.mjs';
import {isApplication} from './application-rules.mjs';
import {E} from './visual-charts.mjs';
import {approvalCurrent,directApplication,complianceRequired,teamWorkflow,admissionOfficer,canAssignAdmissions} from './workflow-policy.mjs';

export function admissionsOverview(state,apps,submitted,leads,followups,allowed,actor){
 if(!allowed.includes('applications'))return '';
 const student=a=>leads.get(a.leadId)?.name||'Student record';
 const row=a=>({id:a.id,name:student(a),detail:[a.school||leads.get(a.leadId)?.school,a.status].filter(Boolean).join(' · ')});
 const live=apps.filter(a=>!a.archived&&!a.historical&&!a.testRecord&&!String(a.id).startsWith('hist26-'));
 const pending=live.filter(a=>isApplication(a)&&a.status==='In review'&&!a.submittedAt&&!a.visaId);
 const statuses=apps.filter(a=>!a.testRecord);
 const stages=[['Submitted',statuses.filter(a=>a.status==='Application submitted')],['Offers',statuses.filter(a=>/^Offer received/i.test(a.status))],['Enrolments',statuses.filter(a=>a.status==='Enrolled')]];
 const lists=[
  ...(teamWorkflow(state)&&actor?[['Awaiting Admissions allocation',pendingAllocations(state,actor,live,leads).map(a=>({...row(a),detail:'Assign staff · '+row(a).detail})),'allocate']]:[]),
  ...(teamWorkflow(state)&&actor?[['Referral linked · choose processing officer',pendingAllocations(state,actor,live,leads,true).map(a=>({...row(a),detail:'Assign staff · '+row(a).detail})),'allocate']].filter(x=>x[1].length):[]),
  ...(allowed.includes('leads')?[['Overdue follow-ups',followups,'lead']]:[]),
  ['Document corrections',pending.filter(a=>a.complianceApproval?.status==='Returned for correction').map(row),'app'],
  ['Ready to submit',pending.filter(a=>a.complianceApproval?.status!=='Returned for correction'&&(directApplication(state,a)||approvalCurrent(state,a)||!complianceRequired(state))).map(row),'app']
 ];
 const rows=(items,act)=>items.map(i=>`<button type="button" class="glass-record" ${act==='allocate'?'data-ops="assignApplication"':'data-act="'+act+'"'} data-id="${E(i.id)}"><b>${E(i.name)}</b><small>${E(i.detail)}</small></button>`).join('')||'<p>No matching records.</p>';
 return `<section class="admissions-glass"><article class="pipeline"><h2>Admissions overview</h2><p>Current register statuses · all dates, including historical records</p><div class="glass-stages">${stages.map(([name,set],i)=>`<details class="glass-stage stage-${i}" data-dashboard-section="stage:${E(name)}"><summary><span>${name}</span><strong>${set.length}</strong><i aria-hidden="true"></i></summary><div>${rows(set.map(row),'app')}</div></details>`).join('')}</div><details class="period-submissions" data-dashboard-section="period-submissions"><summary>Submitted in selected period · ${submitted.length}</summary><p>Includes applications with a recorded submission date in this period.</p><div>${rows(submitted.map(row),'app')}</div></details></article><article class="attention-glass"><h2>Needs attention</h2>${lists.map(([name,set,act])=>`<details data-dashboard-section="attention:${E(name)}"><summary><span>${E(name)}</span><b>${set.length}</b></summary><div>${rows(set,act)}</div></details>`).join('')}</article></section>`;
}
