import {esc} from './view-controls.mjs';
const human=x=>String(x).replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replace(/^./,s=>s.toUpperCase());
const integer=x=>Number(x||0).toLocaleString('en-NG');
const local=x=>{const d=new Date(x);return Number.isFinite(+d)?new Intl.DateTimeFormat('en-NG',{timeZone:'Africa/Lagos',dateStyle:'medium',timeStyle:'short'}).format(d)+' WAT':'Not recorded'};
const cells=(rows)=>rows.map(row=>'<tr>'+row.map(x=>'<td>'+esc(String(x??''))+'</td>').join('')+'</tr>').join('');
const table=(head,rows)=>'<div class="table-scroll"><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+cells(rows)+'</tbody></table></div>';
const entries=x=>Object.entries(x||{}).map(([k,v])=>[human(k),integer(v)]);
const pairs=x=>(x||[]).map(r=>[r.label,integer(r.count)]);
const amount=x=>Number(x||0).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
export function yearEndPanel({status='loading',data=null}={}){
 const nowYear=Number(new Date(Date.now()+3600000).toISOString().slice(0,4)),year=data?.currentYear||nowYear;
 let output='<section class="panel" aria-label="Year-end closure"><div class="panel-head"><h2>Annual close &amp; rollover</h2><button type="button" data-year-end-refresh>Refresh archive</button></div><p>Operating year: <strong>'+esc(String(year))+'</strong>. Open cases, outstanding payments, staff targets and student records remain live. No manual reset is required.</p>';
 if(status==='loading')return output+'<p role="status">Loading year-end archive…</p></section>';
 if(status==='error')return output+'<p role="alert">The year-end archive could not be loaded. Existing reports remain available. Use Refresh archive to retry.</p></section>';
 const reports=Array.isArray(data?.reports)?data.reports:[];
 if(!reports.length)return output+(year===2026?'<p>2026 closure scheduled for 1 January 2027, 12:00 AM WAT.</p>':'<p>The '+esc(String(year-1))+' archive has not been captured yet. The scheduled job will retry; operational records are unaffected.</p>')+'</section>';
 for(const r of reports){
  output+='<details '+(r===reports[0]?'open':'')+'><summary><strong>'+esc(String(r.year))+' annual management snapshot</strong> · Captured '+esc(local(r.capturedAt))+'</summary>';
  if(r.lateCapture)output+='<p role="status">Captured after the closing boundary. Status figures show the capture time, not a reconstructed midnight view.</p>';
  output+='<p>'+esc(r.basis||'')+'</p><p><button type="button" data-year-end-export="'+esc(String(r.year))+'">Download year-end CSV</button></p>';
  output+='<h3>Calendar-year activity</h3>'+table(['Metric','Count'],entries(r.activity));
  output+='<h3>Intake year</h3>'+table(['Cohort','Applications'],[[r.year,integer(r.intake?.closingYearTotal)],[r.nextYear,integer(r.intake?.nextYearTotal)]]);
  output+=table([String(r.year)+' intake','Count'],pairs(r.intake?.closingYear))+table([String(r.nextYear)+' intake','Count'],pairs(r.intake?.nextYear));
  output+=table([String(r.year)+' intake status','Count'],pairs(r.intake?.closingYearStatus))+table([String(r.nextYear)+' intake status','Count'],pairs(r.intake?.nextYearStatus));
  output+='<h3>Open work carried forward</h3>'+table(['Metric','Count'],entries(r.carryForward));
  output+='<h3>Finance · recorded transactions only</h3>'+table(['Currency','Recorded receipts','Amount'],(r.finance?.recordedPaymentsByCurrency||[]).map(x=>[x.currency,x.count,amount(x.amount)]))+table(['Currency','Ledger account','Debits','Credits'],(r.finance?.ledger||[]).map(x=>[x.currency,x.account,amount(x.debitMinor/100),amount(x.creditMinor/100)]));
  output+='<h3>Staff appraisal and retained targets</h3>'+table(['Staff','Role','Lead target','Application target','Leads','Applications','Submitted','Open cases','Follow-ups completed','Tasks completed','Audit events'],(r.staff||[]).map(x=>[x.name,x.role,x.leadTarget,x.appTarget,x.leadsCreated,x.applicationsCreated,x.applicationsSubmitted,x.openApplications,x.followupsCompleted,x.tasksCompleted,x.auditEvents]));
  output+='<h3>Agent / referral performance</h3>'+table(['Referral','Applications created','Closing intake','Next intake','Open cases'],(r.referrals||[]).map(x=>[x.name,x.applicationsCreated,x.closingIntakeApplications,x.nextIntakeApplications,x.openApplications]));
  output+='<h3>Database inventory at capture</h3>'+table(['Register','Records'],entries(r.inventory))+'</details>';
 }
 return output+'</section>';
}
function csvCell(x){let s=String(x??'');if(typeof x==='string'&&/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
export function yearEndCSV(r){
 const rows=[['Section','Item','Metric','Value','Currency'],['Metadata','Closing year','Year',r.year],['Metadata','Captured','UTC',r.capturedAt],['Metadata','Boundary','UTC',r.boundaryAt],['Metadata','Workspace version','Version',r.workspaceVersion],['Metadata','Late capture','Boolean',r.lateCapture],['Metadata','Basis','Description',r.basis]];
 const add=(section,item,metrics)=>Object.entries(metrics||{}).forEach(([k,v])=>rows.push([section,item,human(k),v]));
 add('Activity',String(r.year),r.activity);add('Carry forward','Open work',r.carryForward);add('Inventory','Database',r.inventory);
 rows.push(['Intake',String(r.year),'Total',r.intake?.closingYearTotal],['Intake',String(r.nextYear),'Total',r.intake?.nextYearTotal]);
 for(const [k,label] of [['closingYear',r.year],['nextYear',r.nextYear],['closingYearStatus',r.year+' status'],['nextYearStatus',r.nextYear+' status']])for(const x of r.intake?.[k]||[])rows.push(['Intake',String(label),x.label,x.count]);
 for(const x of r.finance?.recordedPaymentsByCurrency||[]){rows.push(['Finance','Recorded payments','Count',x.count,x.currency],['Finance','Recorded payments','Amount',x.amount,x.currency])}
 rows.push(['Finance','Posted journals','Count',r.finance?.postedJournalCount]);
 for(const x of r.finance?.ledger||[])rows.push(['Finance',x.account,'Debit',x.debitMinor/100,x.currency],['Finance',x.account,'Credit',x.creditMinor/100,x.currency]);
 for(const x of r.staff||[]){const {name,...metrics}=x;add('Staff',name,metrics)}
 for(const x of r.referrals||[]){const {name,...metrics}=x;add('Referral',name,metrics)}
 return '\uFEFF'+rows.map(row=>Array.from({length:5},(_,i)=>csvCell(row[i])).join(',')).join('\r\n')
}
