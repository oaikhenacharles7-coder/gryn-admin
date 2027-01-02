// A shared result view for structured searches and conversational shortlists.
// Server-provided status is displayed conservatively, never inferred from text.
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}};
const cells=[['Course','course'],['Duration','duration'],['Tuition fee','tuitionFee'],['Intake','intake'],['Deposit','deposit'],['Installment plan','installmentPlan'],['English requirement','englishRequirement'],['Qualification needed','qualificationNeeded'],['Scholarships','scholarship'],['Application deadline','applicationDeadline'],['CAS deadline','casDeadline'],['Deposit deadline','depositDeadline']];
const current=(option,now)=>option.status==='Reviewed catalogue'&&Number.isFinite(Date.parse(option.expiresAt))&&Date.parse(option.expiresAt)>now;
const label=(option,now)=>current(option,now)?'Reviewed catalogue':option.status==='Reviewed catalogue'?'Review expired — refresh search':'Research only — confirmation required';
const val=x=>esc(x===undefined||x===null||x===''?'Not confirmed':x);
export function renderSchoolComparison(result,now=Date.now()){
 const options=Array.isArray(result?.options)?result.options:[];
 const leads=Array.isArray(result?.researchLeads)?result.researchLeads:[];
 const reviewed=options.filter(o=>current(o,now)).length;
 const source=(url,text)=>{const u=link(url);return u?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>':'Official source unavailable';};
 const renderLead=o=>'<li><strong>'+val(o.schoolName)+'</strong> — '+val(o.courseTitle)+'<br><small>Research only — verify programme and recruitment conditions</small><br>'+source(o.sourceUrl,'Review source')+'</li>';
 const table=options.length?'<div class="smart-compare" tabindex="0" aria-label="Course comparison"><table><thead><tr><th scope="col">Comparison</th>'+options.map(o=>'<th scope="col">'+val(o.schoolName)+'</th>').join('')+'</tr></thead><tbody><tr><th scope="row">Verification</th>'+options.map(o=>'<td>'+esc(label(o,now))+'</td>').join('')+'</tr><tr><th scope="row">Recruitment route</th>'+options.map(o=>'<td>'+val(o.route)+'</td>').join('')+'</tr>'+cells.map(([name,key])=>'<tr><th scope="row">'+esc(name)+'</th>'+options.map(o=>'<td>'+val(current(o,now)||o.status!=='Reviewed catalogue'?o[key]:null)+'</td>').join('')+'</tr>').join('')+'<tr><th scope="row">Source for review</th>'+options.map(o=>'<td class="enquiry-course-link">'+source(o.courseUrl,'Official course page')+'</td>').join('')+'</tr></tbody></table></div>':'<p>No course match has been confirmed. Broaden the search or request catalogue review.</p>';
 return '<section class="panel" aria-label="Search results"><h3>School comparison · '+val(result?.country)+'</h3><p role="status">'+reviewed+' current reviewed · '+(options.length-reviewed)+' research or refresh required</p><p>'+esc(result?.notice||'Admission and availability remain subject to university confirmation.')+'</p>'+table+(leads.length?'<h4>Additional research leads (not confirmed)</h4><ul>'+leads.map(renderLead).join('')+'</ul>':'')+'</section>';
}
