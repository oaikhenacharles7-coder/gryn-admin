import {visiblePayment,who,CURRENCIES,profit,canEdit} from './enterprise.mjs';
import {isConfirmedReceipt,reportedPaymentAmount} from './payment-records.mjs?v=payments1231';
import {esc,button,table} from './view-controls.mjs';
import {barChart} from './visual-charts.mjs';
const arr=x=>Array.isArray(x)?x:[];
const minor=x=>{if(typeof x!=='number'&&typeof x!=='string')return 0;const n=Math.round(Number(x)*100);return Number.isSafeInteger(n)&&n>0?n:0;};
const money=(x,c)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:c,minimumFractionDigits:0,maximumFractionDigits:2}).format(x/100);
const validMonth=x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(x||''));
const monthEnd=(y,m)=>new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
export function financeRange(period='all',anchor=''){
 if(period==='all'||!validMonth(anchor))return{from:'',to:'',label:'All time'};
 const [y,m]=anchor.split('-').map(Number),n=x=>String(x).padStart(2,'0');
 if(period==='month')return{from:anchor+'-01',to:monthEnd(y,m),label:anchor};
 if(period==='quarter'){const q=Math.floor((m-1)/3),start=q*3+1;return{from:y+'-'+n(start)+'-01',to:monthEnd(y,start+2),label:'Q'+(q+1)+' '+y};}
 if(period==='year')return{from:y+'-01-01',to:y+'-12-31',label:String(y)};
 return{from:'',to:'',label:'All time'};
}
const inRange=(date,r)=>{const d=String(date||'').slice(0,10);return (!r.from||d>=r.from)&&(!r.to||d<=r.to);};
// The legacy reconciliation tool wrote this exact source note before structured evidence was introduced.
// Ignore arbitrary free text, never infer a receipt date or currency from a generic application note.
export function workbookEvidence(a,pending=[]){
 const w=a.depositWorkbook||pending.find(p=>p.depositWorkbook?.reportedDepositGBP)?.depositWorkbook;
 if(w&&minor(w.reportedDepositGBP))return{reportedMinor:minor(w.reportedDepositGBP),source:w.sourceKey||'Deposit workbook',refund:!!w.refundRequested||w.reportedStage==='Refund requested',intake:w.sectionIntake||''};
 const note=String(a.applicationNotes||'');
 const m=note.match(/(?:^|\n)January 2027 deposit workbook: GBP ([\d,]+(?:\.\d{1,2})?) reported paid; awaiting actual receipt date and reference before recording\. Source: Paid Deposit and Visa Update Per- School\.xlsx, ([^\n.]{1,100} row \d+)\./);
 if(!m)return null;const amount=minor(m[1].replace(/,/g,''));return amount?{reportedMinor:amount,source:m[2],refund:false,intake:'January 2027'}:null;
}
const refundFlag=p=>p.refundRequested===true||p.depositWorkbook?.refundRequested===true||p.depositWorkbook?.reportedStage==='Refund requested'||p.status==='Refund requested';
const key=(a,l,k)=>String(a[k]??l[k]??'');
export function financeDashboardData(s,actor,filters={}){
 const u=who(s,actor),corporate=['Owner','Operations'].includes(u?.accessRole),range=financeRange(filters.period,filters.anchor);
 const currency=filters.currency&&CURRENCIES[filters.currency]?filters.currency:'';
 const lmap=new Map(arr(s.leads).map(l=>[l.id,l])),apps=new Map(arr(s.applications).filter(a=>lmap.has(a.leadId)&&visiblePayment(s,actor,lmap.get(a.leadId),a)).map(a=>[a.id,a]));
 const getLead=a=>lmap.get(a.leadId);
 const apMatch=a=>{const l=getLead(a);return (!filters.intakeYear||key(a,l,'intakeYear')===filters.intakeYear)&&(!filters.intake||key(a,l,'intake')===filters.intake)&&(!filters.agentId||l.referralId===filters.agentId);};
 const appRecords=arr(s.payments).filter(p=>apps.has(p.appId)),eligibleApps=[...apps.values()].filter(apMatch);
 const payScope=p=>apps.has(p.appId)&&apMatch(apps.get(p.appId))&&(!filters.staffId||p.staffId===filters.staffId)&&(!currency||p.currency===currency);
 const confirmed=appRecords.filter(p=>isConfirmedReceipt(p)&&minor(p.amount)&&CURRENCIES[p.currency]&&payScope(p)&&inRange(p.paidDate,range));
 const pending=appRecords.filter(p=>!isConfirmedReceipt(p)&&payScope(p));
 const totals=new Map();
 for(const p of confirmed){const row=totals.get(p.currency)||{currency:p.currency,tuition:0,service:0,other:0,total:0,count:0,tuitionCount:0,serviceCount:0};const v=minor(p.amount);row[p.type==='Tuition deposit'?'tuition':p.type==='Service charges'?'service':'other']+=v;row.total+=v;row.count++;if(p.type==='Tuition deposit')row.tuitionCount++;if(p.type==='Service charges')row.serviceCount++;totals.set(p.currency,row);}
 const currencyTotals=[...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency));
 const trend=currencyTotals.map(r=>{const values=new Map();for(const p of confirmed.filter(p=>p.currency===r.currency)){const month=p.paidDate.slice(0,7);values.set(month,(values.get(month)||0)+minor(p.amount));}const observed=[...values.keys()].sort();return{currency:r.currency,months:observed.slice(-12).map(name=>({name,value:values.get(name)})),older:Math.max(0,observed.length-12)};});

 const byApp=new Map();
 for(const p of appRecords){const list=byApp.get(p.appId)||[];list.push(p);byApp.set(p.appId,list);}
 const reports=[],refunds=[];
 for(const a of eligibleApps){const l=getLead(a),ps=byApp.get(a.id)||[],staff=l.staffId||a.assigneeId||'';
  if(filters.staffId&&staff!==filters.staffId)continue;
  const w=workbookEvidence(a,ps),sameCurrency=!currency||currency==='GBP';
  if(w&&sameCurrency){const receiptMinor=ps.filter(p=>isConfirmedReceipt(p)&&p.type==='Tuition deposit'&&p.currency==='GBP').reduce((n,p)=>n+minor(p.amount),0);reports.push({...w,appId:a.id,student:l.name,reference:a.applicationReference||'',school:a.school||l.school||'',intake:[key(a,l,'intake'),key(a,l,'intakeYear')].filter(Boolean).join(' ')||w.intake,receiptMinor});}
  if((w?.refund&&sameCurrency)||ps.some(p=>refundFlag(p)&&(!currency||p.currency===currency)))refunds.push({appId:a.id,student:l.name,reference:a.applicationReference||'',school:a.school||l.school||''});
 }
 reports.sort((a,b)=>String(a.student).localeCompare(String(b.student)));refunds.sort((a,b)=>String(a.student).localeCompare(String(b.student)));
 // Pending records and workbook evidence are non-additive, and are not included in recorded receipts.
 const unresolvedReports=reports.filter(r=>r.receiptMinor<r.reportedMinor);
 const reportedMinor=reports.reduce((n,r)=>n+r.reportedMinor,0);
 const allStaff=new Set([...apps.values()].map(a=>getLead(a).staffId).filter(Boolean));appRecords.forEach(p=>p.staffId&&allStaff.add(p.staffId));
 const agentIds=new Set([...apps.values()].map(a=>getLead(a).referralId).filter(Boolean));
 const controls=[];const journalMap=new Map(arr(s.journals).map(j=>[j.id,j])),duplicateKeys=new Map();
 for(const p of confirmed){const a=apps.get(p.appId),l=getLead(a),issues=[];
  if(!String(p.reference||'').trim())issues.push('Missing payment reference');
  if(!arr(p.documents).some(d=>d?.id||d?.name)&&!arr(p.files).length)issues.push('Receipt attachment not recorded');
  if(corporate){const j=journalMap.get(p.journalId);
   if(!j||j.sourceId!==p.id||j.currency!==p.currency)issues.push('Journal link missing or inconsistent');
   else{const lines=arr(j.lines),dr=lines.reduce((n,x)=>n+Number(x.debit||0),0),cr=lines.reduce((n,x)=>n+Number(x.credit||0),0);if(dr!==cr||dr!==minor(p.amount))issues.push('Journal amount or balance requires review');}
  }
  const ref=String(p.reference||'').trim().toLowerCase();if(ref){const k=[p.appId,p.paidDate,p.currency,minor(p.amount),ref].join('|');const group=duplicateKeys.get(k)||[];group.push(p.id);duplicateKeys.set(k,group);}
  if(issues.length)controls.push({paymentId:p.id,student:l.name,reference:a.applicationReference||'',school:a.school||l.school||'',issues});
 }
 const controlById=new Map(controls.map(r=>[r.paymentId,r]));
 for(const ids of duplicateKeys.values())if(ids.length>1)for(const id of ids){if(controlById.has(id))controlById.get(id).issues.push('Possible duplicate receipt');else{const p=confirmed.find(p=>p.id===id),a=apps.get(p.appId),l=getLead(a);controls.push({paymentId:id,student:l.name,reference:a.applicationReference||'',school:a.school||l.school||'',issues:['Possible duplicate receipt']});}}
 const ledgerCompatible=corporate&&!filters.intake&&!filters.intakeYear&&!filters.agentId;
 const journalCurrencies=[...new Set(arr(s.journals).map(j=>j.currency).filter(c=>CURRENCIES[c]&&(!currency||c===currency)))].sort();
 const ledger=ledgerCompatible?journalCurrencies.map(c=>{const x=profit(s,{currency:c,from:range.from,to:range.to,staffId:filters.staffId||''});const net=k=>(x.accounts[k]?.credit||0)-(x.accounts[k]?.debit||0);return{currency:c,revenue:x.revenue,costs:x.expenses,surplus:x.profit,studentFundsMovement:net('Student funds payable')};}):[];
 const openInvoices=new Map();if(ledgerCompatible)for(const i of arr(s.invoices).filter(i=>i.status==='Issued'&&CURRENCIES[i.currency]&&(!currency||i.currency===currency)&&(!filters.staffId||i.staffId===filters.staffId))){const r=openInvoices.get(i.currency)||{currency:i.currency,count:0,amount:0};r.count++;if(Number.isSafeInteger(i.amountMinor)&&i.amountMinor>0)r.amount+=i.amountMinor;openInvoices.set(i.currency,r);}
 return{range,currency,corporate,controls,openInvoices:[...openInvoices.values()].sort((a,b)=>a.currency.localeCompare(b.currency)),currencyTotals,trend,confirmed,pending,reports,unresolvedReports,reportedMinor,refunds,ledger,ledgerCompatible,options:{staff:arr(s.staff).filter(x=>allStaff.has(x.id)),agents:arr(s.referrals).filter(x=>agentIds.has(x.id)),years:[...new Set([...apps.values()].map(a=>key(a,getLead(a),'intakeYear')).filter(Boolean))].sort().reverse(),intakes:[...new Set([...apps.values()].map(a=>key(a,getLead(a),'intake')).filter(Boolean))].sort()},apps,lmap};
}
const field=(title,k,items,selected,all)=>'<label>'+esc(title)+'<select data-finance-filter="'+k+'">'+(all!==null?'<option value="">'+esc(all)+'</option>':'')+items.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const textAmounts=(rows,k)=>rows.filter(r=>r[k]!==0).map(r=>'<strong class="fi-value">'+esc(money(r[k],r.currency))+'</strong>').join('')||'<strong class="fi-value fi-empty">No recorded amount</strong>';
const metric=(label,amounts,detail,style='')=>'<div class="fi-metric '+style+'"><span>'+esc(label)+'</span>'+amounts+'<small>'+esc(detail)+'</small></div>';
const note=(p)=>'<p class="fi-note">'+esc(p)+'</p>';
function card(title,body,action=''){return '<section class="fi-panel"><div class="fi-head"><h3>'+esc(title)+'</h3>'+action+'</div>'+body+'</section>';}
export function financeDashboard(s,{actor,filters={},anchor,currencies}){
 const selected={period:'all',anchor,...filters},d=financeDashboardData(s,actor,selected),{range,options,currencyTotals}=d;
 const tuitionCount=currencyTotals.reduce((n,r)=>n+r.tuitionCount,0),serviceCount=currencyTotals.reduce((n,r)=>n+r.serviceCount,0),pending=d.pending.length;
 const filtersHtml=field('Period','period',[['all','All time'],['month','Monthly'],['quarter','Quarterly'],['year','Annual']],selected.period,null)+
 '<label>Reference month<input type="month" data-finance-filter="anchor" value="'+esc(selected.anchor||'')+'"></label>'+
 field('Currency','currency',currencies.map(c=>[c,c]),selected.currency,'All currencies')+
 field('Intake month','intake',options.intakes.map(x=>[x,x]),selected.intake,'All intakes')+
 field('Intake year','intakeYear',options.years.map(x=>[x,x]),selected.intakeYear,'All years')+
 field('Revenue / case staff','staffId',options.staff.map(x=>[x.id,x.name]),selected.staffId,'All accessible staff')+
 field('Referral agent','agentId',options.agents.map(x=>[x.id,x.name]),selected.agentId,'All agents');
 const summary=table(['Currency','Tuition receipts','Service-charge receipts','Other receipts','Total confirmed','Receipts'],currencyTotals.map(r=>[esc(r.currency),esc(money(r.tuition,r.currency)),esc(money(r.service,r.currency)),esc(money(r.other,r.currency)),'<strong>'+esc(money(r.total,r.currency))+'</strong>',r.count]));
 const pendingTable=d.pending.length?table(['Student / application','Purpose','Unconfirmed amount','State','Requested on'],d.pending.map(p=>{const a=d.apps.get(p.appId),l=d.lmap.get(a.leadId),r=reportedPaymentAmount(p);return[esc(l.name)+'<small>'+esc(a.applicationReference||'')+'</small>',esc(p.type||'Other'),r&&CURRENCIES[r.currency]?esc(money(minor(r.amount),r.currency))+'<small>Not confirmed</small>':'Not recorded',esc(p.status==='Recorded'?'Needs receipt review':p.status||'Awaiting details'),esc(String(p.createdAt||'').slice(0,10))];})):note('No active pending requests match the selected filters.');
 const reportedTable=d.reports.length?table(['Student / reference','Intake','Workbook source','Reported GBP','Recorded GBP against application','Reconciliation'],d.reports.map(r=>[esc(r.student)+'<small>'+esc(r.reference)+' · '+esc(r.school)+'</small>',esc(r.intake),esc(r.source),esc(money(r.reportedMinor,'GBP')),esc(money(r.receiptMinor,'GBP')),r.refund?'<span class="fi-flag">Refund requested</span>':r.receiptMinor>=r.reportedMinor?'<span class="fi-tag">Match amount · review reference</span>':'<span class="fi-flag">Awaiting receipt verification</span>'])):note('No workbook deposit evidence matches the selected filters.');
 const refundTable=d.refunds.length?table(['Student','Application','Institution','Status'],d.refunds.map(r=>[esc(r.student),esc(r.reference),esc(r.school),'<span class="fi-flag">Request recorded · not a refund payment</span>'])):note('No reported refund requests match the selected filters.');
 const ledger=d.ledgerCompatible?table(['Currency','Posted service revenue','Posted costs','Net operating movement','Student funds payable · movement'],d.ledger.map(r=>[esc(r.currency),esc(money(r.revenue,r.currency)),esc(money(r.costs,r.currency)),esc(money(r.surplus,r.currency)),esc(money(r.studentFundsMovement,r.currency))])):note('General ledger entries are not reliably linked to individual intakes or referrals. Clear those filters to view the accounting summary.');
 const shortcut=(key,title,detail)=>'<button type="button" data-sub="'+key+'"><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small><span>Open →</span></button>';
 return '<div class="fi-dashboard"><section class="fi-title"><div><p class="fi-kicker">PAYMENT & FINANCE</p><h2>Finance control centre</h2><p>Receipts, student funds, reconciliation and posted accounts.</p></div><div class="fi-actions">'+button('Export finance summary','financeDashboardExport','csv','secondary')+button('Export reconciliation','financeDashboardExport','reconciliation','secondary')+(canEdit(s,actor,'payments')?button('New payment request','newPayment','','primary'):'')+'</div></section>'+
 '<section class="fi-panel fi-filter"><div class="fi-head"><h3>Reporting filters</h3><button type="button" data-act="financeDashboardReset">Reset filters</button></div><div class="fi-fields">'+filtersHtml+'</div><p class="fi-note">Receipt period: <strong>'+esc(range.label)+'</strong> · '+esc(d.currency||'All currencies')+' · Unconfirmed workbook evidence, outstanding requests and refunds are not restricted by a payment date.</p></section>'+
 '<div class="fi-metrics">'+metric('Confirmed tuition deposits',textAmounts(currencyTotals,'tuition'),tuitionCount+' confirmed tuition receipt'+(tuitionCount===1?'':'s'),'fi-tuition')+metric('Confirmed service charges',textAmounts(currencyTotals,'service'),serviceCount+' confirmed service-charge receipt'+(serviceCount===1?'':'s'),'fi-service')+metric('Workbook-reported tuition',d.currency&&d.currency!=='GBP'?'<strong class="fi-value fi-empty">Outside selected currency</strong>':'<strong class="fi-value">'+esc(money(d.reportedMinor,'GBP'))+'</strong>',d.reports.length+' applications · source unverified','fi-pending')+metric('Refund requests','<strong class="fi-value">'+d.refunds.length+'</strong>','Requests only · no disbursement inferred','fi-refund')+'</div>'+
 card('Confirmed receipts by currency',summary+note('Amounts remain in their original currencies. Tuition receipts do not represent agency service revenue; recording a receipt does not establish who holds the funds.'),'<button type="button" data-sub="register">Confirmed receipts →</button>')+
 card('Receipt activity by month',d.trend.length?'<div class="fi-chart-grid">'+d.trend.map(r=>'<div><h4>'+esc(r.currency)+'</h4>'+barChart(r.months,{title:'Recorded receipts '+r.currency,format:n=>money(n,r.currency)})+(r.older?note(r.older+' older payment month(s) included in totals but not displayed in chart.'):'')+'</div>').join('')+'</div>'+note('Shown by recorded payment month and original currency. Only months with confirmed receipts are displayed.'):note('No confirmed receipt activity for the selected filters.'))+
 '<div class="fi-shortcuts">'+shortcut('pending','Pending requests',pending+' awaiting details or verification')+shortcut('register','Receipt register','Search, record and correct receipts')+shortcut('invoices','Service invoices','Billing and settlement')+shortcut('vouchers','Disbursement vouchers','Review, authorise and record')+shortcut('ledger','Journal ledger','Balanced accounting entries')+shortcut('financial','Financial reports','Revenue and costs')+shortcut('office','Office finance','Cashbooks and fund requests')+shortcut('payroll','Payslips','Staff documents')+shortcut('budgets','Budgets','Planning and expenditure')+'</div>'+
 card('Receipt control checks',d.controls.length?table(['Student','Application','Exception','Action'],d.controls.map(r=>[esc(r.student),esc(r.reference),esc(r.issues.join(' · ')),(canEdit(s,actor,'payments',d.lmap.get(d.apps.get(d.confirmed.find(p=>p.id===r.paymentId)?.appId)?.leadId))?button('Review receipt','payment',r.paymentId):'View only')]))+note('Exceptions are for review only; no transaction or journal is automatically changed.'):note('No missing receipt references, attachments'+(d.corporate?' or inconsistent linked journals':'')+' were detected for the selected confirmed receipts. This is a record check, not bank reconciliation.'))+
 card('Outstanding payment requests',pendingTable+note('These requests are not included in confirmed receipts or revenue. Confirm payment against actual evidence.'))+
 card('Reported tuition deposit reconciliation',note('Imported workbook amounts are reported by the source, not financial receipts. Recorded GBP against the application is shown for comparison only; even equal amounts require receipt/reference verification.')+reportedTable)+
 card('Refund request register',refundTable+note('Check the institution’s refund decision and payment evidence before treating a request as paid.'))+
 (d.corporate?card('Posted accounting summary',ledger+note('Based on existing journals, not bank balances or cash custody. Student-funds movement is a ledger movement, not an outstanding balance; direct-to-school deposits and agency-held funds require separate evidence and reconciliation.'))+card('Open service invoices',d.ledgerCompatible?table(['Currency','Unpaid issued invoices','Outstanding billed amount'],d.openInvoices.map(i=>[esc(i.currency),i.count,esc(money(i.amount,i.currency))]))+note('Current issued invoices are not limited by the receipt date range. Outstanding billed amounts are not confirmed receipts.'):note('Clear intake and referral filters to view general service invoices.'),'<button type="button" data-sub="invoices">Open invoices →</button>'):'')+
 '<section class="fi-panel" id="paymentOfficeOverview"><h3>Office finance · selected ledger month</h3><p class="hint" role="status">Loading your authorised office-finance summary…</p></section></div>';
}
export function financeDashboardExport(s,actor,filters={},mode='csv'){
 const d=financeDashboardData(s,actor,filters),v=n=>(n/100).toFixed(2);
 if(mode==='reconciliation')return{title:'Payment reconciliation evidence',headers:['Category','Student','Application','Institution','Currency','Unconfirmed reported amount','Recorded amount comparison','Source / status'],rows:[...d.reports.map(r=>['Workbook evidence',r.student,r.reference,r.school,'GBP',v(r.reportedMinor),v(r.receiptMinor),r.source+(r.refund?' · Refund requested':'')]),...d.pending.map(p=>{const a=d.apps.get(p.appId),l=d.lmap.get(a.leadId),r=reportedPaymentAmount(p);return['Pending request',l.name,a.applicationReference||'',a.school||'',r?.currency||'',r?v(minor(r.amount)):'','',p.status||'Awaiting details'];}),...d.refunds.map(r=>['Refund request',r.student,r.reference,r.school,'','','','Request recorded; not disbursed']),...d.controls.map(r=>['Receipt control exception',r.student,r.reference,r.school,'','','',r.issues.join(' · ')])]};
 const rows=d.currencyTotals.map(r=>['Confirmed receipts',d.range.label,r.currency,v(r.tuition),v(r.service),v(r.other),v(r.total),r.count,'','','','']);
 if(d.reports.length)rows.push(['Workbook reported (unconfirmed)','Undated','GBP','','','','',d.reports.length,v(d.reportedMinor),'','','']);
 rows.push(['Refund requests','Open','','','','','',d.refunds.length,'','','',''],['Receipt control exceptions',d.range.label,'','','','','',d.controls.length,'','','','']);
 for(const l of d.ledger)rows.push(['Posted accounting',d.range.label,l.currency,'','','','','','',v(l.revenue),v(l.costs),v(l.studentFundsMovement)]);
 for(const i of d.openInvoices)rows.push(['Open invoices','Open',i.currency,'','','','',i.count,'','','','',v(i.amount)]);
 return {title:'Finance control centre summary',headers:['Category','Period','Currency','Confirmed tuition','Confirmed service charges','Other confirmed receipts','Confirmed total','Record count','Unconfirmed reported amount','Posted service revenue','Posted costs','Student funds payable movement','Open invoice amount'],rows:rows.map(r=>Array.from({length:13},(_,i)=>r[i]??''))};
}
