export const directory=s=>s.submissionRoutes||[];
const normalize=v=>String(v||'').trim().toLowerCase().replace(/^the /,'').replace(/\s+/g,' ');
export const choices=(s,school)=>directory(s).filter(r=>r.kind==='Partner platform'||normalize(r.school)===normalize(school));
export function safeLink(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||!u.hostname.includes('.')||[...u.searchParams.keys()].some(k=>!['lang','language','locale'].includes(k)))throw Error('Use a public HTTPS entry point without credentials, session details or student data.');
 return u.href;
}
export function updateRoute(s,b){
 const current=directory(s).find(r=>r.id===b.id);
 if(b.id&&(!current||current.revision!==Number(b.revision)))throw Error('This link changed. Reopen the directory.');
 const name=String(b.name||'').trim(),school=String(b.school||'').trim();
 if(!name||name.length>150||school.length>200||!['Direct school','Partner platform'].includes(b.kind)||b.kind==='Direct school'&&!school)throw Error('Enter a platform name, route type and the school for a direct route.');
 const row={id:current?.id||crypto.randomUUID(),name,kind:b.kind,school:b.kind==='Direct school'?school:'',url:safeLink(b.url),revision:(current?.revision||0)+1};
 s.submissionRoutes=[...(s.submissionRoutes||[]).filter(r=>r.id!==row.id),row];
 return row;
}
export function selectedRoute(s,school,id){
 const r=choices(s,school).find(x=>x.id===id);
 if(!r && normalize(school) && id==='catalogue-school:'+normalize(school))return {id,name:school,kind:'Direct school'};
 if(!r)throw Error('Choose a submission platform for this school.');
 return {id:r.id,name:r.name,kind:r.kind};
}

export function blocksEmbedding(url){
 return ['crm.mhglobalgroup.com','grynindexedu.unisetu.com','account.campora.global'].includes(new URL(url).hostname);
}
