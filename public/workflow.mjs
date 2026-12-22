export const STATUSES=['In review','Application submitted','Rejected','Cancelled','Offer received C','Offer received UC','Deposit paid','Pre Cas','CAS Issued','Visa Submitted','Visa Received','Defer','Enrolled'];
export const makeId=()=>globalThis.crypto.randomUUID();
export function freshState(){const state={version:1,leads:[],applications:[],staff:[{id:'staff-1',name:'Ephraim',role:'Administrative Executive',email:'ephraim@example.com'},{id:'staff-2',name:'Samson',role:'Recruitment Counsellor',email:'samson@example.com'}],payments:[],messages:[],workspace:'Gryn Index'};[['Ada Sample','United Kingdom','MSc Management','University of Hertfordshire','staff-1'],['Daniel Demo','Canada','Business Administration','Sample College','staff-2'],['Grace Example','Ireland','MSc Computing','Sample University','staff-1']].forEach((r,i)=>{const lead=saveLead(state,{name:r[0],email:['ada','daniel','grace'][i]+'@example.com',phone:'',country:r[1],course:r[2],school:r[3],staffId:r[4],source:'Website',notes:'Fictional record for testing.'},'lead-'+(i+1),()=> 'app-'+(i+1));if(i===1)setApplicationStatus(state,lead.applicationId,'Offer received UC');});return state}
export function saveLead(state,data,id=makeId(),idFactory=makeId){if(!data.name?.trim())throw Error('Student name is required.');let lead=state.leads.find(l=>l.id===id);const creator=!lead?String(data.createdByStaffId??''):lead.createdByStaffId;const assignedStaffId=!lead&&creator?creator:data.staffId;if(!state.staff.some(s=>s.id===assignedStaffId))throw Error('Assign the lead to a staff member.');if(!lead){lead={id,applicationId:idFactory(),createdAt:new Date().toISOString(),createdByStaffId:creator||null,status:'In review'};state.leads.unshift(lead);state.applications.unshift({id:lead.applicationId,leadId:id,status:'In review',documents:[],createdAt:lead.createdAt,proceededAt:null});}for(const key of ['name','email','phone','country','course','school','intake','intakeYear','source','notes'])lead[key]=String(data[key]??'').trim();lead.staffId=assignedStaffId;return lead}
export function proceed(state,leadId){const lead=state.leads.find(l=>l.id===leadId);if(!lead)throw Error('Lead not found.');let app=state.applications.find(a=>a.id===lead.applicationId);if(!app){app={id:lead.applicationId,leadId,status:'In review',documents:[],createdAt:new Date().toISOString()};state.applications.push(app);}app.proceededAt??=new Date().toISOString();return app}
export function setApplicationStatus(state,appId,status){if(!STATUSES.includes(status))throw Error('Select a valid application status.');const app=state.applications.find(a=>a.id===appId);if(!app)throw Error('Application not found.');app.status=status;const linkedLead=state.leads.find(l=>l.id===app.leadId);if(linkedLead)linkedLead.status=status;if(status==='Application submitted')app.submittedAt??=new Date().toISOString();app.updatedAt=new Date().toISOString();return app}
export function leadStatus(state,lead){return lead.status??state.applications.find(a=>a.id===lead.applicationId)?.status??'In review'}
export function validateState(s){return s?.version===1&&['leads','applications','staff','payments','messages'].every(k=>Array.isArray(s[k]))}

export function leadActionLabel(app){return app&&(app.proceededAt||app.submittedAt||['Application submitted','Offer received C','Offer received UC','Deposit paid','Pre Cas','CAS Issued','Visa Submitted','Visa Received','Enrolled'].includes(app.status))?'View application':'Proceed to application'}

export function setLeadStatus(state,leadId,status){if(!STATUSES.includes(status))throw Error('Choose a valid lead status.');const lead=state.leads.find(l=>l.id===leadId);if(!lead)throw Error('Lead not found.');lead.status=status;lead.attendedAt=new Date().toISOString();return lead}
export function staffSummary(state,staffId,now=Date.now()){const leads=state.leads.filter(l=>l.staffId===staffId),apps=state.applications.filter(a=>leads.some(l=>l.id===a.leadId));const active=apps.filter(a=>!['Rejected','Cancelled','Enrolled'].includes(a.status));return{leads,apps,pending:active.length,unattendedLeads:leads.filter(l=>!l.attendedAt).length,unattendedCases:active.filter(a=>!a.lastWorkedAt).length,overdue:active.filter(a=>applicationFollowupClock(a,leads.find(l=>l.id===a.leadId),a.lastFollowUpAt||a.updatedAt||a.createdAt,5).due<now),issues:(state.issues||[]).filter(i=>i.staffId===staffId&&!i.resolvedAt)}}


export function applicationFollowupClock(app, lead, fallbackStamp, fallbackDays) {
  const day = 86400000;
  if (['Rejected','Cancelled','Enrolled','Defer'].includes(app.status)) return {due:NaN,since:NaN};
  if (app.status !== 'Application submitted') {
    // Older follow-up fields must never override a newer recorded work event or stage change.
    const stamps=[fallbackStamp,app.lastFollowUpAt,app.lastWorkedAt,app.statusChangedAt,app.submittedAt,app.createdAt];
    const since=Math.max(...stamps.map(Date.parse).filter(Number.isFinite));
    return Number.isFinite(since)?{due:since+fallbackDays*day,since,stamp:new Date(since).toISOString()}:{due:NaN,since:NaN};
  }
  let first;
  for (const action of lead?.caseFollowups || []) {
    const due = Date.parse(action.dueAt);
    if (action.appId === app.id && action.status !== 'Completed' && Number.isFinite(due) && (!first || due < first.due))
      first = {due, since: due, stamp: action.dueAt, assignedTo: action.assignedTo, scheduled: true};
  }
  return first || {due: NaN, since: NaN};
}
