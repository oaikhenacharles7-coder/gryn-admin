const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const currencies=['GBP','NGN','GHS','EUR','USD','CAD','AUD','NZD','SEK','TRY','AED','ZAR','CHF','JPY','INR','KES'];
export const destinations=Object.freeze({'United Kingdom':'GBP','Canada':'CAD','Australia':'AUD','Ireland':'EUR','Finland':'EUR','Sweden':'SEK','Malta':'EUR','Spain':'EUR','Türkiye':'TRY','New Zealand':'NZD','Netherlands':'EUR','Germany':'EUR','United States':'USD','Other':'USD'});
export const ukRules=Object.freeze({checked:'2026-12-17',visa:558,ihs:776,london:1570,outside:1203,depLondon:845,depOutside:680});
const money=n=>Math.round((n+Number.EPSILON)*100)/100;
function amount(value,label,{required=false,max=1e9,integer=false,min=0}={}){
 if(value===undefined||value===null||String(value).trim()===''){if(!required)return 0;throw Error('Enter '+label+'.')}
 const n=Number(value);if(!Number.isFinite(n)||n<min||n>max||integer&&!Number.isInteger(n))throw Error('Check '+label+' and enter a valid '+(integer?'whole number':'amount')+'.');return n;
}
export function convert(value,rate,base,home){
 if(!currencies.includes(base)||!currencies.includes(home))throw Error('Choose supported currencies.');
 const n=amount(value,'amount to convert',{required:true});
 const r=base===home?1:amount(rate,'exchange rate',{required:true,min:0.000000001,max:1e7});
 return money(n*r);
}
export function ukIhs(months,{outside=true,people=1}={}){
 const m=amount(months,'estimated visa length',{required:true,integer:true,min:1,max:120});
 const p=amount(people,'travelling applicants',{required:true,integer:true,min:1,max:20});
 if(outside&&m<=6)return 0;
 return Math.ceil(m/6)*ukRules.ihs/2*p;
}
export function calculateStudyCost(input){
 const uk=input.destination==='United Kingdom';
 const base=uk?'GBP':input.base;
 if(!currencies.includes(base)||!currencies.includes(input.home))throw Error('Choose supported currencies.');
 const gross=amount(input.tuition,'total programme tuition',{required:true});
 const scholarship=amount(input.scholarship,'confirmed fee discount');
 const paid=amount(input.paid,'tuition already paid');
 if(scholarship>gross||paid>gross-scholarship)throw Error('Scholarship and tuition paid must not exceed programme tuition.');
 const net=money(gross-scholarship),tuition=money(net-paid);
 const budgetMonths=amount(input.budgetMonths,'living budget period',{required:true,integer:true,min:1,max:120});
 const living=money(budgetMonths*amount(input.monthlyLiving,'monthly living costs',{required:true}));
 const dependants=amount(input.dependants,'number of eligible dependants',{integer:true,max:19});
 const applicants=dependants+1;
 const visa=uk?money(ukRules.visa*applicants):amount(input.visaFees,'visa / permit fees for everyone',{required:true});
 const insurance=uk?ukIhs(input.visaMonths,{outside:input.outside!=='inside',people:applicants}):amount(input.health,'insurance / health fee for everyone',{required:true});
 const lines=[
  ['Remaining tuition',tuition],['Visa / study permit',visa],[uk?'Immigration Health Surcharge (IHS)':'Health insurance / medical charge',insurance],['Living expenses',living],
  ['Flights and transfers',amount(input.flight,'flights and transfers')],['Tests, documents and biometrics',amount(input.tests,'tests and documents')],
  ['School application / service charges',amount(input.service,'application and service charges')],['Other and miscellaneous',amount(input.misc,'miscellaneous expenses')]
 ];
 const total=money(lines.reduce((a,x)=>a+x[1],0)),programme=money(total+paid);
 const contingencyPercent=amount(input.buffer,'currency contingency percentage',{max:100});
 let converted=null,convertedWithBuffer=null,rate=null;
 const rateEntered=String(input.rate??'').trim()!=='';
 if(base===input.home||rateEntered){
   if(base!==input.home&&!String(input.rateDate||'').trim())throw Error('Specify the date of the reference exchange rate.');
   rate=base===input.home?1:amount(input.rate,'exchange rate',{required:true,min:0.000000001,max:1e7});
   converted=convert(total,rate,base,input.home);
   convertedWithBuffer=convert(total*(1+contingencyPercent/100),rate,base,input.home);
 }
 let pof=null;
 if(uk&&String(input.casBalance??'').trim()!==''){
  const cas=amount(input.casBalance,'confirmed outstanding first-year CAS tuition');
  if(cas>tuition)throw Error('Confirmed first-year CAS balance exceeds total remaining programme tuition.');
  const courseMonths=amount(input.courseMonths,'course length',{required:true,integer:true,min:1,max:120});
  const visaMonths=amount(input.visaMonths,'estimated visa length',{required:true,integer:true,min:1,max:120});
  if(!['london','outside'].includes(input.region))throw Error('Choose where the applicant will study.');
  const studentMaintenance=ukRules[input.region==='london'?'london':'outside']*Math.min(courseMonths,9);
  const dependentMaintenance=ukRules[input.region==='london'?'depLondon':'depOutside']*Math.min(visaMonths,9)*dependants;
  pof={cas,studentMaintenance,dependentMaintenance,total:money(cas+studentMaintenance+dependentMaintenance)};
 }
 return {base,home:input.home,gross,scholarship,paid,net,tuition,lines,total,programme,rate,converted,convertedWithBuffer,contingencyPercent,pof};
}
const fmt=(n,c)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c,currencyDisplay:'code',maximumFractionDigits:2}).format(n);
const options=(values,selected)=>values.map(x=>'<option value="'+E(x)+'"'+(x===selected?' selected':'')+'>'+E(x)+'</option>').join('');
const field=(label,name,opts={})=>'<label>'+E(label)+'<input name="'+E(name)+'" type="'+(opts.type||'number')+'" '+(opts.type==='date'?'':'min="'+(opts.min||0)+'" step="'+(opts.step||'0.01')+'"')+' value="'+E(opts.value??'')+'" '+(opts.required?'required':'')+' placeholder="'+E(opts.placeholder||'')+'"></label>';
const select=(label,name,values,chosen)=>'<label>'+E(label)+'<select name="'+name+'">'+options(values,chosen)+'</select></label>';
const css=`
.study-cost{--cost-accent:#713d79;max-width:1300px;margin:0 auto}.study-cost .cost-grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(285px,.8fr);gap:18px;align-items:start}
.study-cost .cost-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.study-cost .cost-fields label{display:flex;flex-direction:column;gap:5px;font-weight:570;min-width:0;font-size:14px}
.study-cost input,.study-cost select{width:100%;box-sizing:border-box;min-height:40px;max-width:100%;font:inherit;color:inherit;background:var(--surface,#fff);border:1px solid #c9bed0;border-radius:8px;padding:8px}
.study-cost .cost-block{padding:18px;border-radius:14px;margin-bottom:14px;border:1px solid #d8ccdb;background:var(--surface,#fff);color:var(--text,#281c2e)}.study-cost .cost-block h3{margin:0 0 10px;font-size:17px}
.study-cost .cost-meta{font-size:13px;line-height:1.5;color:inherit;opacity:.82}.study-cost .cost-total{background:#492950;color:#fff;padding:20px;border-radius:12px;margin:12px 0;overflow-wrap:anywhere}
.study-cost .cost-total dt{font-size:13px;margin-bottom:3px}.study-cost .cost-total dd{font-weight:750;font-size:clamp(22px,3vw,32px);margin:0 0 10px}.study-cost .cost-row{display:flex;gap:10px;justify-content:space-between;padding:9px 0;border-bottom:1px solid #d8ccdb;font-size:14px}
.study-cost .cost-row strong{text-align:right;white-space:normal}.study-cost .cost-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0}.study-cost button{border-radius:8px;padding:9px 12px;font:inherit;cursor:pointer;border:1px solid #a788ac;background:#f4ebf5;color:#472450}.study-cost button[data-fetch-rate]{background:#713d79;color:white;border-color:#713d79}
.study-cost [data-cost-feedback],.study-cost [data-rate-feedback]{min-height:1.4em;font-size:13px;line-height:1.5}.study-cost .cost-warning{padding:10px;border-left:3px solid #b7791f;background:#fff4df;color:#57390c;border-radius:5px;font-size:13px}
.study-cost .cost-results{position:sticky;top:14px}.study-cost [hidden]{display:none!important}.study-cost a{color:inherit;text-decoration:underline}
@media(max-width:850px){.study-cost .cost-grid{grid-template-columns:1fr}.study-cost .cost-results{position:static}}@media(max-width:470px){.study-cost .cost-fields{grid-template-columns:1fr}.study-cost .cost-block{padding:12px}} 
`;
export function studyCostPage(){
 return `<section class="study-cost" data-study-cost><style>${css}</style>
 <div class="cost-block"><h3>Currency & study cost estimator</h3><p class="cost-meta">Prepare an indicative study budget. No student information, banking details or payment is needed. All estimates stay in this browser until you copy them.</p>
 <form data-estimate><div class="cost-fields">
 ${select('Study destination','destination',Object.keys(destinations),'United Kingdom')}
 ${select('Cost currency','base',currencies,'GBP')}
 ${select('Convert budget to','home',currencies,'NGN')}
 ${field('Amount for quick currency conversion','quickAmount',{value:100})}
 ${field('Reference rate — home currency per 1 cost currency','rate',{step:'any',placeholder:'Fetch or enter rate'})}
 ${field('Reference rate date','rateDate',{type:'date'})}
 </div><div class="cost-actions"><button type="button" data-fetch-rate>Get OANDA rate</button><a href="https://www.oanda.com/currency-converter/en/" target="_blank" rel="noopener noreferrer">Open OANDA converter</a></div>
 <p data-rate-feedback role="status">Automatic rates require a licensed OANDA connection. You can enter a verified reference rate and date if unavailable.</p>
 <div class="cost-row"><span>Quick conversion</span><strong data-quick-result>Enter a dated reference rate</strong></div>
 <div class="cost-grid" style="margin-top:18px">
 <div><div class="cost-block"><h3>Tuition</h3><div class="cost-fields">
 ${field('Total tuition for entire programme','tuition',{required:true,placeholder:'Enter from offer / school'})}
 ${field('Confirmed scholarship or discount','scholarship',{value:0})}
 ${field('Tuition deposit / other tuition already paid','paid',{value:0})}
 </div><p class="cost-meta">Payments already made are deducted once. Use total programme fees, not annual tuition if the course lasts longer than a year.</p></div>
 <div class="cost-block"><h3>Visa and healthcare</h3><div class="cost-fields">
 ${field('Eligible accompanying dependants','dependants',{value:0,step:1})}
 <label data-uk>Application location<select name="outside"><option value="outside">Outside the UK</option><option value="inside">Inside the UK</option></select></label>
 <span data-uk style="display:contents">${field('Estimated visa length (months)','visaMonths',{min:1,step:1,placeholder:'Confirm visa period'})}</span>
 <label data-uk>Study location<select name="region"><option value="outside">Outside London</option><option value="london">London</option></select></label>
 <span data-uk style="display:contents">${field('Course duration (months)','courseMonths',{value:12,min:1,step:1})}</span>
 <span data-non-uk hidden style="display:contents">${field('Total visa / permit fees for everyone','visaFees',{placeholder:'Verify current official amount'})}${field('Total health insurance / medical fees','health',{placeholder:'Verify current official amount'})}</span>
 </div><div data-uk class="cost-meta"><p>UK Student route reference checked ${ukRules.checked}. Visa application £558 per applicant and IHS £776 per year charged in six-month increments as applicable. Verify the exact visa period and each dependant's eligibility.</p><a href="https://www.gov.uk/student-visa" target="_blank" rel="noopener noreferrer">Official visa fee</a> · <a href="https://www.gov.uk/healthcare-immigration-application/how-much-pay" target="_blank" rel="noopener noreferrer">Official IHS guidance</a></div></div>
 <div class="cost-block"><h3>Living and travel budget</h3><div class="cost-fields">
 ${field('Living budget duration (months)','budgetMonths',{value:12,min:1,step:1,required:true})}
 ${field('Monthly living cost for whole travelling party','monthlyLiving',{required:true,placeholder:'Rent, food, transport etc.'})}
 ${field('Flights and transfers (total)','flight',{value:0})}
 ${field('Tests, documents and biometrics','tests',{value:0})}
 ${field('Application / service charges','service',{value:0})}
 ${field('Other miscellaneous expenses','misc',{value:0})}
 ${field('Optional exchange contingency (%)','buffer',{value:0,step:'0.1'})}</div>
 <p class="cost-meta">Enter figures in the selected cost currency. Airfares, accommodation, bank charges and personal spending are estimates and may vary.</p></div>
 <div class="cost-block" data-uk><h3>UK visa funds estimate (optional)</h3>
 ${field('Confirmed remaining first academic year tuition on CAS','casBalance',{placeholder:'Enter amount when confirmed'})}
 <p class="cost-meta">Separate from total travel cost. Estimates standard Student route maintenance for up to nine months. Check exemptions, sponsorship, timing and evidence rules for the actual applicant. <a href="https://www.gov.uk/student-visa/money" target="_blank" rel="noopener noreferrer">Official funds guidance</a> · <a href="https://www.gov.uk/student-visa/family-members" target="_blank" rel="noopener noreferrer">Dependants</a></p>
 </div></div>
 <div class="cost-results"><div class="cost-block"><h3>Estimated budget</h3><div data-cost-result aria-live="polite"><p>Enter tuition and living costs.</p></div><p data-cost-feedback role="alert"></p><div class="cost-actions"><button type="button" data-copy-estimate disabled>Copy estimate</button><button type="button" data-clear-estimate>Clear</button></div>
 <p class="cost-meta">Reference rates are indicative. Your bank or card provider may charge a different exchange rate and fees. This is a planning estimate and does not confirm visa eligibility or proof-of-funds compliance.</p></div></div></div>
 </form></div></section>`;
}
export function mountStudyCost(root,{apiRoot='/api/gryn'}={}){
 if(!root||root.dataset.mounted)return;root.dataset.mounted='true';
 const form=root.querySelector('form'),el=name=>form.elements.namedItem(name),data=()=>Object.fromEntries(new FormData(form)),get=sel=>root.querySelector(sel);
 const feedback=get('[data-cost-feedback]'),rateFeedback=get('[data-rate-feedback]'),out=get('[data-cost-result]'),quick=get('[data-quick-result]'),copy=get('[data-copy-estimate]'),fetchButton=get('[data-fetch-rate]');
 let provider=null,last=null,request=0,timestamp=null,conversionSource='Staff-entered reference';
 const today=()=>new Date().toISOString().slice(0,10);
 el('rateDate').max=today();
 function setCurrency(){
  const uk=el('destination').value==='United Kingdom';
  el('base').value=destinations[el('destination').value]||'USD';el('base').disabled=uk;
  for(const n of root.querySelectorAll('[data-uk]'))n.hidden=!uk;
  for(const n of root.querySelectorAll('[data-non-uk]'))n.hidden=uk;
  clearRate();
 }
 function current(){return {...data(),base:el('base').value,home:el('home').value,rate:el('rate').value,rateDate:el('rateDate').value};}
 function clearRate(){request++;provider=null;timestamp=null;conversionSource='Staff-entered reference';el('rate').value='';el('rateDate').value='';fetchButton.disabled=false;rateFeedback.textContent='Choose Get OANDA rate or enter a dated reference rate.';}
 function rateDateValid(d){return /^\d{4}-\d{2}-\d{2}$/.test(d||'')&&d<=today()&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;}
 function describeRate(x){
  if(x.base===x.home)return 'Same currency · no exchange applied';
  if(!x.rate)return 'No exchange rate entered';
  return conversionSource+' · '+(timestamp||x.rateDate)+' · 1 '+x.base+' = '+x.rate+' '+x.home;
 }
 function draw(){
  let x=current();last=null;copy.disabled=true;feedback.textContent='';
  let invalid=x.base!==x.home&&String(x.rate).trim()&&!rateDateValid(x.rateDate);
  try{quick.textContent=x.base===x.home||x.rate&&rateDateValid(x.rateDate)?fmt(convert(x.quickAmount,x.rate,x.base,x.home),x.home):'Enter a dated reference rate';}catch{quick.textContent='Check amount and rate';}
  try{
   if(invalid)throw Error('Enter a valid rate date (today or earlier).');
   const r=calculateStudyCost(x),currency=r.base;
   const row=(k,v)=>'<div class="cost-row"><span>'+E(k)+'</span><strong>'+E(fmt(v,currency))+'</strong></div>';
   const age=x.base!==x.home&&r.rate?Math.floor((Date.now()-Date.parse(timestamp||x.rateDate))/86400000):0;
   out.innerHTML='<dl class="cost-total"><dt>Estimated remaining study budget</dt><dd>'+E(fmt(r.total,currency))+'</dd>'+(r.converted!==null?'<dt>Converted to '+E(r.home)+'</dt><dd>'+E(fmt(r.converted,r.home))+'</dd>':'')+'</dl>'+
   row('Total programme tuition after discount',r.net)+row('Tuition already paid',r.paid)+r.lines.map(([k,v])=>row(k,v)).join('')+
   row('Full budget including tuition already paid',r.programme)+
   (r.convertedWithBuffer!==null&&r.contingencyPercent>0?'<p><strong>With '+E(r.contingencyPercent)+'% exchange contingency · '+E(fmt(r.convertedWithBuffer,r.home))+'</strong></p>':'')+
   '<p class="cost-meta">'+E(describeRate(x))+'</p>'+
   (age>2?'<p class="cost-warning">The rate is more than two days old. Refresh or verify it before advising a student.</p>':'')+
   (r.pof?'<h3>Separate UK visa funds estimate</h3>'+row('First-year tuition outstanding',r.pof.cas)+row('Student maintenance estimate',r.pof.studentMaintenance)+row('Dependant maintenance estimate',r.pof.dependentMaintenance)+row('Indicative funds requirement',r.pof.total)+(r.rate!==null?'<p class="cost-meta">Converted at reference rate · '+E(fmt(convert(r.pof.total,r.rate,r.base,r.home),r.home))+'</p>':'')+'<p class="cost-meta">This is separate from the travel budget. Confirm circumstances and use current official guidance.</p>':'');
   last={r,x,source:describeRate(x)};copy.disabled=false;
  }catch(e){out.innerHTML='<p>Complete the required budget fields.</p>';feedback.textContent=e.message;}
 }
 root.addEventListener('input',e=>{
  const name=e.target.name;
  if(['base','home'].includes(name))clearRate();
  if(name==='rate'||name==='rateDate'){request++;fetchButton.disabled=false;provider=null;timestamp=null;conversionSource='Staff-entered reference';rateFeedback.textContent='Enter the rate and date from your verified source. Staff-entered figures are not automatically validated by OANDA.';}
  draw();
 });
 el('destination').addEventListener('change',()=>{setCurrency();draw()});
 form.addEventListener('submit',e=>{e.preventDefault();draw()});
 fetchButton.onclick=async()=>{
  const base=el('base').value,home=el('home').value,token=++request;
  if(base===home){el('rate').value='1';el('rateDate').value=today();rateFeedback.textContent='Same currency.';draw();return;}
  fetchButton.disabled=true;rateFeedback.textContent='Checking OANDA…';
  try{
   const res=await fetch(apiRoot+'/study-fx?'+new URLSearchParams({base,home}),{cache:'no-store',signal:AbortSignal.timeout(12000)});
   const d=await res.json();
   if(token!==request||!root.isConnected||base!==el('base').value||home!==el('home').value)return;
   if(!res.ok)throw Error(d.error||'Automatic OANDA rate is unavailable.');
   if(d.base!==base||d.home!==home||d.source!=='OANDA spot midpoint'||!(Number(d.rate)>0)||!Number.isFinite(Date.parse(d.asOf)))throw Error('OANDA response was not a valid rate for this pair.');
   provider=d;timestamp=d.asOf;conversionSource=d.source;el('rate').value=String(d.rate);el('rateDate').value=d.asOf.slice(0,10);
   rateFeedback.textContent='OANDA reference received · '+new Date(d.asOf).toLocaleString('en-GB');
  }catch(e){if(token===request&&root.isConnected)rateFeedback.textContent=(e instanceof SyntaxError?'Automatic OANDA rate unavailable in this environment.':e.message)+' You can enter a verified dated rate.';}
  finally{if(token===request&&root.isConnected){fetchButton.disabled=false;draw()}}
 };
 copy.onclick=async()=>{
  if(!last)return;const {r,x,source}=last;
  const message=['GRYN INDEX | Estimated study budget',x.destination,'All costs are indicative.',...r.lines.map(([k,v])=>k+' — '+fmt(v,r.base)),'Remaining study budget — '+fmt(r.total,r.base),r.converted===null?'':('Converted total — '+fmt(r.converted,r.home)),r.convertedWithBuffer!==null&&r.contingencyPercent>0?'With exchange contingency — '+fmt(r.convertedWithBuffer,r.home):'',source,r.pof?'Separate indicative UK visa funds — '+fmt(r.pof.total,r.base):'','Confirm actual school fees, government charges and exchange rates before payment.'].filter(Boolean).join('\n');
  try{await navigator.clipboard.writeText(message);feedback.textContent='Estimate copied. Review before sharing.'}catch{const t=document.createElement('textarea');t.value=message;t.setAttribute('aria-label','Estimate to copy manually');out.append(t);t.select();feedback.textContent='Select and copy the estimate.'}
 };
 get('[data-clear-estimate]').onclick=()=>{form.reset();setCurrency();draw()};
 setCurrency();draw();
}
