// Private, on-device previews. The API still decides whether each file can be read.
// Do not use a PDF iframe or a browser plug-in inside the review dialog.
const SELECTOR='details[data-shared-preview],details[data-case-preview]';
const maxBytes=10*1024*1024;
const active=new Map();
let installed=false;
const make=(tag,text,attrs={})=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
const docButton=box=>box.querySelector('button[data-act="doc"][data-id]');
const fileName=box=>(box.querySelector('summary')?.textContent||'CRM document').split(' · ').slice(1).join(' · ').trim()||'CRM document';
const message=err=>err?.message||'The document could not be opened.';
export function previewKind(type){const value=String(type||'').toLowerCase().split(';')[0].trim();return value==='application/pdf'?'pdf':/^image\/(jpeg|png)$/.test(value)?'image':value==='text/plain'?'text':'original';}
export function previewScale(width,height,zoom=1){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid PDF page size.');
 // Limit the canvas even for very large scanned documents and mobile devices.
 return Math.min(3,1400*zoom/width,2300/height,Math.sqrt(3000000/(width*height)));
}
export async function requestReviewDocument(id,{signal,send=fetch}={}){
 if(!/^[a-zA-Z0-9-]{8,100}$/.test(String(id)))throw Error('This document reference is invalid.');
 const response=await send('/api/gryn/files/'+encodeURIComponent(id),{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',signal});
 if(!response.ok){let detail;try{detail=(await response.json()).error;}catch{}throw Error(detail||'Document could not be opened. Check your access or sign in again.');}
 const declared=Number(response.headers.get('content-length')||0);if(declared>maxBytes)throw Error('This document exceeds the 10 MB preview limit. Ask the officer for a smaller copy.');
 const blob=await response.blob();
 if(!blob.size||blob.size>maxBytes)throw Error('This document is empty or exceeds the 10 MB preview limit.');
 return blob;
}
function dispose(box){
 const old=active.get(box);if(!old)return;
 active.delete(box);old.abort.abort();old.render?.cancel?.();try{const task=old.pdfTask?.destroy?.();task?.catch?.(()=>{});}catch{}
 if(old.url)URL.revokeObjectURL(old.url);
 if(old.canvas)old.canvas.width=old.canvas.height=0;
 old.host.replaceChildren();
}
const current=(box,entry)=>active.get(box)===entry&&box.isConnected&&box.open&&!entry.abort.signal.aborted;
function control(label,handler){const b=make('button',label,{type:'button',class:'secondary smallbtn'});b.addEventListener('click',handler);return b;}
function fail(box,host,err){
 host.replaceChildren(make('p',message(err),{role:'alert'}),control('Retry preview',()=>{dispose(box);openPreview(box);}));
}
async function pdfPreview(box,entry,blob){
 const pdf=await import('/vendor/pdf.min.mjs');
 if(!current(box,entry))return;
 pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs';
 const data=new Uint8Array(await blob.arrayBuffer());
 if(!current(box,entry))return;
 const task=pdf.getDocument({data,isEvalSupported:false,enableXfa:false,disableFontFace:false,stopAtErrors:true});
 entry.pdfTask=task;
 const doc=await task.promise;if(!current(box,entry))return;
 let page=1,zoom=1,busy=false;
 const toolbar=make('div',null,{class:'gryn-doc-toolbar','aria-label':'PDF page navigation'});
 const count=make('span','',{role:'status','aria-live':'polite','data-review-pdf-count':''});
 const canvas=make('canvas',null,{'data-review-pdf-canvas':'',role:'img'});
 entry.canvas=canvas;
 const viewport=make('div',null,{class:'gryn-doc-page'});
 viewport.append(canvas);
 const prev=control('Previous page',()=>view(page-1));
 const next=control('Next page',()=>view(page+1));
 const input=make('input',null,{type:'number',min:'1',max:String(doc.numPages),'aria-label':'PDF page number',inputmode:'numeric',value:'1'});
 const go=control('Go to page',()=>{const n=Number(input.value);if(Number.isInteger(n)&&n>=1&&n<=doc.numPages)view(n);else input.value=String(page);});
 const select=make('select',null,{'aria-label':'PDF zoom'});
 for(const [value,label] of [['1','Fit width'],['1.25','125%'],['1.5','150%']])select.append(make('option',label,{value}));
 select.addEventListener('change',()=>{zoom=Number(select.value);view(page);});
 toolbar.append(prev,input,go,next,count,select);
 const feedback=make('p','',{role:'status','aria-live':'polite'});
 const controls=[prev,next,input,go,select];
 entry.host.replaceChildren(toolbar,feedback,viewport);
 async function view(n){
  if(busy||n<1||n>doc.numPages||!current(box,entry))return;
  busy=true;delete canvas.dataset.rendered;controls.forEach(c=>c.disabled=true);feedback.textContent='Rendering page '+n+'…';
  try{
   const p=await doc.getPage(n);if(!current(box,entry))return;
   const base=p.getViewport({scale:1}),scaled=p.getViewport({scale:previewScale(base.width,base.height,zoom)});
   canvas.width=Math.ceil(scaled.width);canvas.height=Math.ceil(scaled.height);canvas.style.width=(zoom*100)+'%';canvas.style.maxWidth=zoom===1?'100%':'none';canvas.style.height='auto';
   const render=p.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:scaled,background:'white'});
   entry.render=render;
   await render.promise;if(!current(box,entry))return;
   page=n;input.value=String(page);count.textContent='Page '+page+' of '+doc.numPages;canvas.setAttribute('aria-label',fileName(box)+', page '+page+' of '+doc.numPages);feedback.textContent='';
   canvas.dataset.rendered='true';
  }catch(e){if(current(box,entry)){delete canvas.dataset.rendered;feedback.textContent='Could not render this page. '+message(e);}}
  finally{entry.render=null;busy=false;if(current(box,entry)){controls.forEach(c=>c.disabled=false);prev.disabled=page<=1;next.disabled=page>=doc.numPages;}}
 }
 await view(1);
}
async function openPreview(box){
 const host=box.querySelector('[data-preview-body]'),id=docButton(box)?.dataset.id;
 if(!host||!box.open||active.has(box))return;
 const entry={host,abort:new AbortController()};active.set(box,entry);host.replaceChildren(make('p','Loading secure document preview…',{role:'status'}));
 try{
  const blob=await requestReviewDocument(id,{signal:entry.abort.signal});
  if(!current(box,entry))return;
  const kind=previewKind(blob.type);
  if(kind==='pdf')await pdfPreview(box,entry,blob);
  else if(kind==='image'){
   const img=make('img',null,{alt:fileName(box),class:'gryn-doc-image'});entry.url=URL.createObjectURL(blob);img.src=entry.url;img.addEventListener('error',()=>{if(current(box,entry))fail(box,host,Error('This image could not be displayed. Download the original to check it.'));},{once:true});host.replaceChildren(img);
  }else if(kind==='text'){
   const text=await blob.text();if(current(box,entry))host.replaceChildren(make('pre',text,{class:'gryn-doc-text'}));
  }else host.replaceChildren(make('p','This format needs an original document reader. Use Download original and review the complete document before approving.'));
 }catch(e){if(current(box,entry))fail(box,host,e);}
}
async function downloadOriginal(box,button){
 if(button.disabled)return;
 button.disabled=true;
 try{
  const blob=await requestReviewDocument(button.dataset.id);
  if(!box.isConnected)return;
  const link=make('a',null,{download:fileName(box),href:URL.createObjectURL(blob)});
  try{document.body.append(link);link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);}
 }catch(e){
  if(box.isConnected){const p=make('p',message(e),{role:'alert','data-review-download-error':''});box.querySelector('[data-review-download-error]')?.remove();button.after(p);}
 }finally{button.disabled=false;}
}
export function installCompliancePreviews(){
 if(installed||typeof document==='undefined')return;installed=true;
 const style=make('style',null,{'data-compliance-preview-style':''});style.textContent='.gryn-doc-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0}.gryn-doc-toolbar input{width:68px;min-width:0;margin:0}.gryn-doc-toolbar select{width:auto;min-width:0;margin:0}.gryn-doc-page{overflow:auto;max-height:min(72vh,800px);background:#e9e6ef;padding:4px;border-radius:6px}.gryn-doc-page canvas{display:block;background:white;margin:auto}.gryn-doc-image{display:block;max-width:100%;max-height:75vh;object-fit:contain;margin:auto}.gryn-doc-text{max-height:65vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}@media(max-width:620px){.gryn-doc-toolbar{gap:6px}.gryn-doc-toolbar button{font-size:12px;padding:8px}.gryn-doc-page{max-height:65vh}}';document.head.append(style);
 // Capture the non-bubbling toggle before the old iframe handler runs.
 document.addEventListener('toggle',event=>{const box=event.target;if(!box.matches?.(SELECTOR))return;event.stopImmediatePropagation();if(box.open)void openPreview(box);else dispose(box);},true);
 // Shared-case attachments aren't present in the ordinary register. The server's
 // specific file authorization, not a broad client-side case listing, is authoritative.
 document.addEventListener('click',event=>{const button=event.target.closest?.('button[data-act="doc"][data-id]'),box=button?.closest(SELECTOR);if(!box)return;event.preventDefault();event.stopImmediatePropagation();void downloadOriginal(box,button);},true);
 document.addEventListener('close',event=>{if(event.target.tagName==='DIALOG')for(const box of active.keys())if(event.target.contains(box))dispose(box);},true);
 new MutationObserver(()=>{for(const box of active.keys())if(!box.isConnected||box.closest('dialog')&&!box.closest('dialog').open)dispose(box);}).observe(document.body,{subtree:true,childList:true});
}
