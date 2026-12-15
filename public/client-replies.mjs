const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function responseReport(s,now=Date.now()){
 const staff=new Map((s.staff||[]).filter(u=>u.accessRole!=='Referral').map(u=>[u.id,u.name]));
 const external=new Set((s.referrals||[]).map(u=>u.id));
 const leads=new Map((s.leads||[]).map(l=>[l.id,l]));
 const waiting=[],answered=[];
 for(const c of s.conversations||[]){
  if(c.kind!=='referral'||!c.id)continue;
  const l=leads.get(c.leadId);
  let start=null;
  for(const m of [...(c.messages||[])].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
   const at=Date.parse(m.at);
   if(!m.from||!Number.isFinite(at)||at>now||m.internal||m.system)continue;
   if(external.has(m.from)||[l?.referralId,l?.studentAccountId,c.caseExternalId].includes(m.from))start??=at;
   else if(staff.has(m.from)&&start!==null&&at>=start){
    answered.push({by:m.from,name:staff.get(m.from),elapsed:at-start,at});start=null;
   }
  }
  if(start!==null)waiting.push({id:c.id,title:c.subject||'Client conversation',elapsed:now-start});
 }
 return {waiting:waiting.sort((a,b)=>b.elapsed-a.elapsed),answered};
}
const time=ms=>ms<60000?'Under 1 min':(ms>=3600000?Math.floor(ms/3600000)+' h ':'')+Math.floor(ms/60000)%60+' min';
export function serviceDesk(s){
 const {waiting,answered}=responseReport(s),by=new Map();
 for(const x of answered){const a=by.get(x.by)||{name:x.name,count:0,total:0};a.count++;a.total+=x.elapsed;by.set(x.by,a)}
 return '<section class="panel"><h2>Client replies · '+waiting.length+' waiting</h2><p>Oldest first · elapsed time includes nights and weekends. Only visible portal conversations are counted.</p><div style="max-height:18rem;overflow:auto">'+
 (waiting.map(x=>'<p><button type="button" class="secondary" data-service-thread="'+esc(x.id)+'">'+esc(x.title)+'</button> <strong>'+time(x.elapsed)+'</strong></p>').join('')||'<p>No unanswered client messages found.</p>')+
 '</div><details><summary>Average time to first reply · '+answered.length+' answered requests</summary><p>Measured from the first unanswered client message to the next staff reply in the same thread.</p>'+
 ([...by.values()].map(x=>'<p>'+esc(x.name)+' · '+x.count+' replies · '+time(x.total/x.count)+'</p>').join('')||'No replies measured yet.')+'</details></section>';
}