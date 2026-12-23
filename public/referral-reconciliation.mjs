import {esc} from './view-controls.mjs';
export const RECONCILIATION_TASK_ID='1839e8db-c3f7-4c8e-a6f2-febaa877d0a8';
export const isReconciliationTask=t=>t?.id===RECONCILIATION_TASK_ID;
export async function mountReferralReconciliation(root,taskId,{save,request=fetch}){
 const status=root.querySelector('[role=status]'),list=root.querySelector('[data-referral-cases]');
 const refresh=root.querySelector('[data-referral-refresh]');
 async function load(){
  refresh.disabled=true;status.textContent='Loading unresolved referrals…';list.replaceChildren();
  try{
   const response=await request('/api/gryn/referral-assignment?taskId='+encodeURIComponent(taskId),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000)});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Unable to load reconciliation cases.');
   status.textContent=data.cases.length?data.cases.length+' unresolved student case(s) · '+data.cases.reduce((n,c)=>n+c.applications.length,0)+' applications':'No unresolved referrals remain. You may complete the task.';
   for(const c of data.cases){
    const row=document.createElement('section');row.className='panel';
    const app=c.applications[0];
    row.innerHTML='<h3>'+esc(c.student)+'</h3>'+c.applications.map(a=>'<p><strong>'+esc(a.reference)+'</strong> · '+esc(a.school)+' · '+esc(a.course)+'</p>').join('');
    if(c.studentPortalLinked||!app){
     row.insertAdjacentHTML('beforeend','<p>Contact Operations before assigning this case.</p>');list.append(row);continue;
    }
    row.insertAdjacentHTML('beforeend','<label>Verified referral<select data-referral-choice><option value="">Select the registered referral</option>'+data.agents.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+esc(p.accessStatus)+'</option>').join('')+'</select></label><label><input type="checkbox" data-referral-confirm> I verified this student belongs to the selected referral and authorise sharing all '+c.applications.length+' linked application(s).</label><button type="button" class="primary" data-referral-save>Save referral</button><p role="status"></p>');
    const button=row.querySelector('[data-referral-save]'),feedback=row.querySelector('[role=status]');
    button.onclick=async()=>{
     const referralId=row.querySelector('[data-referral-choice]').value;
     if(!referralId||!row.querySelector('[data-referral-confirm]').checked){feedback.textContent='Choose a registered referral and confirm ownership first.';return;}
     button.disabled=true;
     try{await save({taskId,appId:app.id,referralId,expectedApplicationIds:app.applicationIds,expectedReferralId:'',identityConfirmed:true});await load();}
     catch(e){feedback.textContent=e.message||'Unable to save. Refresh and retry.';}finally{button.disabled=false;}
    };
    list.append(row);
   }
  }catch(e){status.textContent=e.message||'Unable to load cases. Please retry.';}finally{refresh.disabled=false;}
 }
 refresh.onclick=load;await load();
}
export function reconciliationMarkup(){
 return '<section id="referralReconciliation"><h3>Unresolved referral assignments</h3><p>Choose a registered referral only after checking the original referral evidence. If ownership is unclear, leave the case unresolved and record a follow-up.</p><button type="button" data-referral-refresh>Refresh cases</button><p role="status">Loading…</p><div data-referral-cases></div></section>';
}
