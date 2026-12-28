// The deadline covers the full response, including a prefetched response or a
// custom transport that does not observe this request's AbortSignal.
export async function requestJSON(path,body,{send=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms)),onRetry=()=>{},attempts=5,timeoutMs=globalThis.grynLow?90000:30000}={}){
 const value=body?{...body,...(path.endsWith('/action')&&!body._requestId?{_requestId:crypto.randomUUID()}:{} )}:undefined;
 const safe=!body||path.endsWith('/action');
 for(let attempt=0;;attempt++){
  const controller=new AbortController();
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new DOMException('The CRM request timed out.','AbortError'));},timeoutMs);});
  try{
   return await Promise.race([timeout,(async()=>{
    const r=await send(path,{cache:'no-store',signal:controller.signal,...(value?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{})});
    let data;try{data=await r.json();}catch{throw Object.assign(Error('CRM returned an unreadable response.'),{status:r.status,retry:r.ok||[408,429,500,502,503,504].includes(r.status)});}
    if(!r.ok)throw Object.assign(Error(data.error||'CRM request failed.'),{status:r.status,retry:[408,429,500,502,503,504,409].includes(r.status)&&!data.conflict});
    return data;
   })()]);
  }catch(e){
   if(!safe||attempt>=attempts-1||e.status&&!e.retry)throw e;
   clearTimeout(timer);
   onRetry(attempt+1);await pause(Math.min(15000,1000*2**attempt));
  }finally{clearTimeout(timer);}
 }
}
