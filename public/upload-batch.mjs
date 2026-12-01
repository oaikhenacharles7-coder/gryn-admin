// Isolate file validation failures; keep result order and limit concurrent requests.
export async function uploadBatch(files, upload, concurrency=3){
 const list=Array.from(files),results=new Array(list.length);let next=0;
 await Promise.all(Array.from({length:Math.min(concurrency,list.length)},async()=>{
  while(next<list.length){const index=next++,file=list[index];try{results[index]={file,value:await upload(file,index)};}catch(error){results[index]={file,error:String(error?.message||'Upload failed. Please retry.')};}}
 }));
 return {accepted:results.filter(r=>!r.error).map(r=>r.value),rejected:results.filter(r=>r.error).map(r=>({name:r.file.name,error:r.error}))};
}
export function showUploadResults(rejected,acceptedCount){
 if(!rejected.length)return;
 let box=document.querySelector('#uploadResults');if(!box){box=document.createElement('section');box.id='uploadResults';box.setAttribute('role','alert');box.style.cssText='position:fixed;bottom:20px;left:20px;right:20px;z-index:10050;padding:18px;background:var(--panel,#fff);color:var(--text,#222);border:2px solid #b45309;max-height:45vh;overflow:auto;box-shadow:0 4px 20px #0003';document.body.append(box);}
 box.replaceChildren();const title=document.createElement('strong');title.textContent=`${acceptedCount} document(s) saved. ${rejected.length} document(s) need attention.`;box.append(title);
 for(const item of rejected){const p=document.createElement('p');p.textContent=item.name+': '+item.error;box.append(p);}
 const hint=document.createElement('p');hint.textContent='Only select the files listed above when retrying. Successfully saved documents do not need to be uploaded again.';box.append(hint);
 const close=document.createElement('button');close.type='button';close.textContent='Dismiss';close.onclick=()=>box.remove();box.append(close);
}
