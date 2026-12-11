const sampleMail = require('./sample-mail.cjs');
module.exports=async(req,res)=>{
 const u=new URL(req.url,'https://'+req.headers.host);
 const route=String(req.query.route||'');
 res.setHeader('Cache-Control','private, no-store');
 if(!process.env.STAGE_KEY||process.env.VERCEL_ENV!=='preview')return res.status(503).end();
 if(req.method!=='GET'&&req.headers.origin!=='https://'+req.headers.host)return res.status(403).end();
 if(!/^(stage\/(status|enter|test\/(access|save|mfa|backup|restore))|api\/gryn\/[a-z0-9/-]+)$/.test(route))return res.status(404).end();
 if(route.startsWith('stage/')&&req.method!=='GET')return res.status(405).end();
 const host='https://gryn-crm-staging.oaikhenacharles7.workers.dev';
 const h={'X-Stage-Key':process.env.STAGE_KEY,'Content-Type':'application/json',Origin:host};
 const cookie=(req.headers.cookie||'').match(/(?:^|;\s*)(gryn_session=[a-zA-Z0-9-]+)/);
 if(cookie)h.Cookie=cookie[1];
 u.searchParams.delete('route');
 if (route.startsWith('api/gryn/staff-mail/')) {
  if (!cookie) return res.status(401).end();
  const session=await fetch(host+'/api/gryn/state?sync=1',{headers:h,redirect:'manual',signal:AbortSignal.timeout(12000)});
  if (!session.ok) return res.status(session.status).end();
  await session.body?.cancel();
  return sampleMail(req,res,route,u.searchParams);
 }
 const r=await fetch(host+'/'+route+u.search,{method:req.method,headers:h,redirect:'manual',
 body:req.method==='POST'?JSON.stringify(req.body):undefined,signal:AbortSignal.timeout(25000)});
 for(const k of ['content-type','set-cookie','location'])if(r.headers.has(k))res.setHeader(k,r.headers.get(k));
 res.status(r.status).end(Buffer.from(await r.arrayBuffer()));
};
