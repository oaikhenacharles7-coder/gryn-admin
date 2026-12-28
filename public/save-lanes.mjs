// A linked student case is an atomic save lane. Independent records never wait for
// an unrelated local conflict. Finance and staff/assignment changes stay conservative.
import {rebaseChanges} from './state-sync.mjs';
const caseKeys=new Set(['leads','applications','visas','payments']);
const financeKeys=new Set(['payments','journals','vouchers','invoices','budgets','payslips']);
const row=(state,key,id)=>state[key]?.find?.(r=>r.id===id);
function leadId(c,state){
 const r=c.value||c.before||row(state,c.key,c.id);
 if(c.key==='leads')return r?.id||c.id;
 if(c.key==='applications'||c.key==='visas')return r?.leadId||row(state,c.key,c.id)?.leadId;
 if(c.key==='payments')return r?.leadId||row(state,'applications',r?.appId)?.leadId;
 return null;
}
export function saveLane(c,state,edits=[]){
 const student=leadId(c,state);
 // A financial posting may create a journal and change the linked case together.
 const linkedFinance=new Set(edits.filter(x=>financeKeys.has(x.key)).map(x=>leadId(x,state)).filter(Boolean));
 const staffChanged=new Set(edits.filter(x=>x.key==='staff').map(x=>x.id));
 const l=student&&(c.key==='leads'?(c.value||c.before):row(state,'leads',student));
 const relatedStaff=l&&[l.staffId,l.admissionId,l.relationshipId,l.marketingId,c.value?.assigneeId].some(id=>staffChanged.has(id));
 if(c.key==='staff'||relatedStaff)return 'staff-assignment-transaction';
 if(financeKeys.has(c.key)||student&&linkedFinance.has(student))return 'finance-transaction';
 if(caseKeys.has(c.key))return student?'case:'+student:'unresolved-case-transaction';
 if(c.key==='audit')return 'audit';
 return c.key+':'+c.id;
}
export function isolateSaveLanes(remote,edits,reported=[]){
 const rebased=rebaseChanges(remote,edits);
 const conflicts=[...rebased.conflicts,...reported];
 const blocked=new Set(conflicts.map(c=>saveLane(edits.find(e=>e.key===c.key&&e.id===c.id)||c,remote,edits)));
 // Audit messages may describe several records; don't save an audit entry before its related data.
 if(blocked.size)blocked.add('audit');
 const held=edits.filter(c=>blocked.has(saveLane(c,remote,edits)));
 const ready=rebased.changes.filter(c=>!blocked.has(saveLane(c,remote,edits)));
 return {held,ready,conflicts:rebased.conflicts.filter(c=>held.some(e=>e.key===c.key&&e.id===c.id)),blocked:[...blocked]};
}
export function containsHeldLane(targets,held,state){
 if(!held?.length)return false;
 const all=[...held,...targets],lanes=new Set(held.filter(x=>x.key!=='audit').map(c=>saveLane(c,state,all)));
 return targets.some(c=>c.key!=='audit'&&lanes.has(saveLane(c,state,all)));
}
export function heldRecord(id,held,state){
 if(!id||!held?.length)return false;
 const targets=['leads','applications','visas','payments','staff','tasks','issues','queries','appraisals','vouchers','invoices','budgets','payslips','journals','notices','messages','chats'].flatMap(key=>{
  const value=row(state,key,id);return value?[{key,id,value}]:[];
 });
 return containsHeldLane(targets,held,state);
}
