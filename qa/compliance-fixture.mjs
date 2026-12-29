// Standalone synthetic CRM fixture: no upstream forwarding, no real users or records.
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {freshState} from '../public/workflow.mjs';
import {migrate,visibleLead} from '../public/enterprise.mjs';
import {approvalSnapshot,snapshotMatches} from '../public/workflow-policy.mjs';
export const origin='http://localhost:8765';
export const credentials={reviewer:'qa-reviewer@example.invalid',operations:'qa-ops@example.invalid',officer:'qa-officer@example.invalid',password:'Synthetic-QA-only'};
function pdfFile(){
 const p1='0.12 0.3 0.7 rg 50 500 495 200 re f\n1 1 1 rg BT /F1 22 Tf 70 635 Td (SYNTHETIC VISA DOCUMENT - PAGE ONE) Tj ET';
 const p2='0.12 0.6 0.32 rg 50 450 495 250 re f\n1 1 1 rg BT /F1 22 Tf 70 635 Td (SYNTHETIC VISA DOCUMENT - PAGE TWO) Tj ET';
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 7 0 R >> >> /Contents 5 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',...([p1,p2].map(p=>'<< /Length '+Buffer.byteLength(p)+' >>\nstream\n'+p+'\nendstream')),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 let text='%PDF-1.4\n',offsets=[0];for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(text));text+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n'}const xref=Buffer.byteLength(text);text+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(text);
}
const syntheticPDF=pdfFile();
export function makeFixture(){
 const state=migrate(freshState());state.workflowPolicy='team-compliance-v2';
 const now=()=>new Date().toISOString(),day=()=>now().slice(0,10);
 const actorForEmail={[credentials.reviewer]:'demo-rm',[credentials.operations]:'demo-ops',[credentials.officer]:'staff-1'};
 Object.assign(state.staff.find(s=>s.id==='demo-rm'),{name:'QA Independent Reviewer',email:credentials.reviewer});
 Object.assign(state.staff.find(s=>s.id==='demo-ops'),{name:'QA Operations',email:credentials.operations});
 Object.assign(state.staff.find(s=>s.id==='staff-1'),{name:'QA Assigned Officer',email:credentials.officer,managerId:'qa-team-manager'});
 state.staff.push({id:'qa-team-manager',name:'QA Other Team Manager',accessRole:'Relationship Management',sessionVersion:0,managerId:''});
 Object.assign(state,{notifications:[],conversations:[],quickMessages:[],cases:[],activityLog:[],avatarDirectory:[],payments:[],journals:[],referrals:[],audit:[],settings:{},drafts:[],tasks:Object.values(actorForEmail).map(staffId=>({id:'task-'+staffId,staffId,day:day(),text:'QA plan',done:false}))});
 const a=state.applications.find(x=>x.id==='app-1'),l=state.leads.find(x=>x.id===a.leadId),app=state.applications.find(x=>x.id==='app-3'),appLead=state.leads.find(x=>x.id===app.leadId);
 Object.assign(l,{name:'QA Visa Student',staffId:'staff-1',admissionId:'staff-1',relationshipId:'qa-team-manager',applicationId:a.id,status:'Visa pending',caseDocuments:[]});
 Object.assign(a,{school:'QA University',course:'QA course',country:'UK',program:'Master - taught',applicationReference:'QA-001',visaId:'qa-visa-001',status:'Visa pending',documents:[]});
 const doc={id:'qa-visa-pdf-001',name:'QA visa evidence.pdf',category:'Bank statement',size:syntheticPDF.length,type:'application/pdf'};
 const v={id:a.visaId,appId:a.id,leadId:l.id,status:'Visa pending',assigneeId:'staff-1',type:'Study visa',documents:[doc],createdAt:now()};state.visas=[v];
 Object.assign(appLead,{name:'QA Application Student',staffId:'staff-1',admissionId:'staff-1',relationshipId:'qa-team-manager',caseDocuments:[],status:'In review'});
 Object.assign(app,{status:'In review',school:'QA University',course:'QA application',country:'UK',program:'Master - taught',applicationReference:'QA-002',documents:[{...doc,id:'qa-app-pdf-001',name:'QA application evidence.pdf'}]});
 const initial=structuredClone(state),sessions=new Map(),actions=[],fileReads=[],drafts=new Map(),receipts=new Map();let revision=1;
 const authorised=req=>sessions.get(/(?:^|;\s*)qa_session=([^;]+)/.exec(req.headers.cookie||'')?.[1]);
 const reviewer=id=>['demo-rm','demo-ops'].includes(id);
 const waiting=()=>v.complianceApproval?.status==='Returned for correction'&&v.complianceReviewRequest?.status!=='Pending';
 function snapshot(actor){
  const copy=structuredClone(state);copy.leads=copy.leads.filter(x=>visibleLead(state,actor,x));const ids=new Set(copy.leads.map(x=>x.id));copy.applications=copy.applications.filter(x=>ids.has(x.leadId));copy.visas=copy.visas.filter(x=>ids.has(x.leadId));
  if(reviewer(actor))copy.complianceQueue=[{id:a.id,visa:true,student:l.name,reference:a.applicationReference,school:a.school,course:a.course,officer:'QA Assigned Officer',status:waiting()?'Returned for correction':v.complianceApproval?.status==='Approved'?'Approved':'Awaiting review',canReview:!waiting(),correction:waiting()?v.complianceApproval.note:'',documents:1,received:Date.now()},{id:app.id,student:appLead.name,reference:app.applicationReference,school:app.school,course:app.course,officer:'QA Assigned Officer',status:app.complianceApproval?.status==='Approved'?'Approved':app.complianceApproval?.status==='Returned for correction'?'Returned for correction':'Awaiting review',canReview:!app.complianceApproval,documents:1,received:Date.now()}];
  return {actor,actors:[actor],version:revision,state:copy};
 }
 function view(actor,id){if(!reviewer(actor)||![a.id,app.id].includes(id)||(id===a.id&&waiting())||(id===app.id&&app.complianceApproval))return null;const A=id===a.id?a:app,L=id===a.id?l:appLead,V=id===a.id?v:null;return {appId:id,visaId:V?.id||'',context:{workflowPolicy:state.workflowPolicy,leads:[structuredClone(L)],applications:[structuredClone(A)],visas:V?[structuredClone(V)]:[],staff:structuredClone(state.staff)},reviewSnapshot:approvalSnapshot(state,A,V)};}
 const json=(res,status,obj,headers={})=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store',...headers});res.end(JSON.stringify(obj));};
 const read=async req=>{let chunks=[];for await(const c of req)chunks.push(c);return JSON.parse(Buffer.concat(chunks).toString()||'{}')};
 const root=path.resolve('.vercel/output/static'),mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.wasm':'application/wasm'};
 const server=http.createServer(async(req,res)=>{try{
  const u=new URL(req.url,origin),p=u.pathname;
  const actor=authorised(req);
  if(p==='/api/gryn/login'&&req.method==='POST'){const b=await read(req),id=actorForEmail[b.email];if(!id||b.password!==credentials.password)return json(res,401,{error:'Invalid fixture credentials'});const token=randomUUID();sessions.set(token,id);return json(res,200,{actor:id},{'Set-Cookie':'qa_session='+token+'; Path=/; HttpOnly; SameSite=Strict'});}
  if(p.startsWith('/api/')){
   if(!actor)return json(res,401,{error:'Sign in to isolated QA'});
   if(p==='/api/gryn/state'&&req.method==='GET')return json(res,200,snapshot(actor));
   if(p==='/api/gryn/compliance-case'&&req.method==='GET'){const d=view(actor,u.searchParams.get('appId'));return d?json(res,200,d):json(res,403,{error:'Case not accessible.'});}
   if(p.startsWith('/api/gryn/files/')&&req.method==='GET'){const id=p.split('/').at(-1),visa=id===doc.id,ok=(visa&&(actor==='staff-1'||reviewer(actor)&&!waiting()))||(id==='qa-app-pdf-001'&&(actor==='staff-1'||reviewer(actor)&&!app.complianceApproval));if(!ok)return json(res,403,{error:'File not accessible.'});fileReads.push({actor,id});res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Length':syntheticPDF.length});return res.end(syntheticPDF);}
   if(p==='/api/gryn/action'&&req.method==='POST'){
    const b=await read(req),key=actor+':'+b._requestId;
    if(b._requestId&&receipts.has(key))return json(res,200,receipts.get(key));
    const A=b.appId===a.id?a:b.appId===app.id?app:null,V=A===a?v:null,R=V||A;if(!R||b.visaId!==(V?.id||undefined))return json(res,403,{error:'Case not accessible.'});
    if(!snapshotMatches(state,A,V,b.reviewSnapshot)||JSON.stringify(R.complianceApproval||null)!==b.reviewDecision)return json(res,409,{error:'Stale document revision',conflict:true});
    if(b.action==='workflowRequestReview'&&V&&actor==='staff-1'&&waiting()&&b.checked&&b.note){R.complianceReviewRequest={status:'Pending',snapshot:approvalSnapshot(state,A,V),note:b.note,at:now(),reviewers:['demo-rm','demo-ops']};}
    else if(reviewer(actor)&&(!V||!waiting())&&b.action==='workflowApprove'&&b.checked){R.complianceApproval={status:'Approved',by:actor,snapshot:approvalSnapshot(state,A,V),note:b.note,at:now()};delete R.complianceReviewRequest;}
    else if(reviewer(actor)&&(!V||!waiting())&&b.action==='workflowReturn'&&b.note){R.complianceApproval={status:'Returned for correction',by:actor,snapshot:approvalSnapshot(state,A,V),note:b.note,at:now(),assignee:'staff-1'};delete R.complianceReviewRequest;state.notifications.push({id:randomUUID(),staffId:'staff-1',title:'Visa documents returned for correction',text:b.note,recordId:R.id,createdAt:now()});}
    else return json(res,403,{error:'Decision not permitted'});
    actions.push({actor,action:b.action,id:R.id});revision++;const result={...snapshot(actor),ok:true};if(b._requestId)receipts.set(key,result);return json(res,200,result);
   }
   if(p==='/api/gryn/state'&&req.method==='POST'){const b=await read(req);if((b.changes||[]).some(x=>['applications','leads','visas','payments'].includes(x.key)))return json(res,403,{error:'Fixture records can only change using the dedicated review actions'});return json(res,200,snapshot(actor));}
   if(p==='/api/gryn/form-drafts'){const b=req.method==='GET'?Object.fromEntries(u.searchParams):await read(req),key=actor+':'+b.kind+':'+(b.id||'');if(req.method==='GET')return json(res,200,drafts.get(key)||{fields:[],revision:0});const d={fields:b.fields||[],revision:1};drafts.set(key,d);return json(res,200,d);}
   if(p==='/api/gryn/notifications')return json(res,200,{notifications:state.notifications.filter(x=>x.staffId===actor)});
   if(p==='/api/gryn/modules/activity')return json(res,200,req.method==='POST'?{ok:true}:{serverTime:Date.now(),liveSessions:{},presence:{},mail:[],minutes:[],completions:[],locations:{}});
   if(p==='/api/gryn/logout'){sessions.delete(/(?:^|;\s*)qa_session=([^;]+)/.exec(req.headers.cookie||'')?.[1]);return json(res,200,{ok:true},{'Set-Cookie':'qa_session=; Path=/; Max-Age=0'});}
   if(p.includes('unread'))return json(res,200,{unread:0,count:0});
   if(p.includes('location'))return json(res,200,{status:'not-shared',locations:{}});
   return json(res,404,{error:'Not enabled in isolated QA'});
  }
  if(!['GET','HEAD'].includes(req.method))return json(res,403,{error:'No external operations'});
  const file=path.resolve(root,p==='/'?'index.html':'.'+p);if(!file.startsWith(root+path.sep))return json(res,403,{error:'Invalid path'});const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"});res.end(req.method==='HEAD'?undefined:data);
 }catch(error){if(!res.headersSent)json(res,error.code==='ENOENT'?404:500,{error:error.code==='ENOENT'?'Fixture asset not found':'Fixture failure'});else res.end();if(error.code!=='ENOENT')console.error(error);}});
 return {server,initial,status:()=>({state:structuredClone(state),actions:[...actions],fileReads:[...fileReads],sessions:[...sessions.values()]})};
}
