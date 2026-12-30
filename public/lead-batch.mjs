import {requestJSON} from './network-retry.mjs';
const fields={name:'name',fullname:'name',studentname:'name',email:'email',emailaddress:'email',phone:'phone',phonenumber:'phone',mobile:'phone',country:'country',destination:'country',course:'course',school:'school',intake:'intake',intakeyear:'intakeYear',source:'source',platform:'source',notes:'notes'};
export function parseCampaign(text){
 const input=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
 const lines=[];let row=[],value='',quoted=false,closed=false;
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(quoted){
   if(c!=='"')value+=c;
   else if(input[i+1]==='"'){value+='"';i++}
   else{quoted=false;closed=true}
  }else if(c===','||c==='\n'){
   row.push(value.trim());value='';closed=false;
   if(c==='\n'){if(row.some(Boolean))lines.push(row);row=[]}
  }else if(c==='"'&&!value&&!closed)quoted=true;
  else if(closed||c==='"')throw Error('Check CSV quotation marks.');
  else value+=c;
 }
 if(quoted||lines.length<2||lines.length>101)throw Error('Check CSV format and select 1–100 leads.');
 const keys=lines.shift().map(x=>fields[x.toLowerCase().replace(/[ _-]/g,'')]);
 if(!keys.includes('name')||!keys.some(k=>k==='email'||k==='phone')||keys.some(k=>typeof k!=='string')||new Set(keys).size!==keys.length)throw Error('Match the template headings. Include Name and Email or Phone.');
 return lines.map((r,i)=>{if(r.length!==keys.length)throw Error('Check column count on record '+(i+1));return Object.fromEntries(keys.map((k,j)=>[k,r[j]]))});
}
export function campaignDialog({dialog,esc,save,apply}){
 dialog('Import marketing leads','<p>Upload a CSV with Name and Phone or Email. Save phone numbers as text to keep leading zeros. Up to 100 leads per batch.</p><a download="Gryn-Marketing-Leads.csv" href="data:text/csv;charset=utf-8,Name%2CPhone%2CEmail%2CCountry%2CCourse%2CSchool%2CIntake%2CIntake%20Year%2CSource%2CNotes%0A">Download CSV template</a><label>Marketing CSV<input type="file" accept=".csv,text/csv" id="leadFile"></label><div id="campaignSummary" role="status"></div><div id="campaignRows"></div>');
 const el=id=>document.getElementById(id),file=el('leadFile'),out=el('campaignRows'),msg=el('campaignSummary');
 const post=b=>requestJSON('/api/gryn/lead-batch',b,{attempts:1});
 file.onchange=async()=>{
  const f=file.files[0];out.replaceChildren();if(!f)return;file.disabled=true;
  try{
   if(f.size>500000)throw Error('CSV must be under 500 KB.');
   msg.textContent='Checking contacts…';
   const {rows,people}=await post({rows:parseCampaign(await f.text())});
   if(!out.isConnected)return;
   const ok=rows.filter(r=>!r.error);
   const options='<option value="">Choose staff</option>'+people.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
   msg.textContent=ok.length+' ready · '+(rows.length-ok.length)+' excluded. Nothing saved yet.';
   out.innerHTML='<label>Assign all eligible rows<select id="assignAll">'+options+'</select></label><div class="tablewrap"><table><thead><tr><th>Lead</th><th>Contact</th><th>Assign to</th></tr></thead><tbody>'+rows.map(({row,error})=>'<tr><td>'+esc(row.name)+'</td><td>'+esc(row.phone||row.email)+'</td><td>'+(error?esc(error):'<select aria-label="Officer for '+esc(row.name)+'" data-officer>'+options+'</select>')+'</td></tr>').join('')+'</tbody></table></div><button type="button" class="primary" id="importLeads">Import and assign '+ok.length+' leads</button>';
   const selects=[...out.querySelectorAll('[data-officer]')],submit=el('importLeads');
   el('assignAll').onchange=e=>selects.forEach(s=>s.value=e.target.value);submit.disabled=!ok.length;
   submit.onclick=async()=>{
    if(selects.some(s=>!s.value)){msg.textContent='Choose staff for all eligible rows.';return}
    file.disabled=submit.disabled=true;
    try{
     await save();const result=await post({commit:true,rows:ok.map(({row},i)=>({...row,staffId:selects[i].value}))});
     apply(result);
    }catch(e){msg.textContent=e.message;file.disabled=submit.disabled=false}
   };
  }catch(e){msg.textContent=e.message}finally{file.disabled=false}
 };
}
