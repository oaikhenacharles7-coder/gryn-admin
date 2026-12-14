const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function openDocumentSharing(file=null){
 const api=(document.querySelector('#logout')?'/api/crm':'/api/gryn')+'/tools?feature=shared-documents';
 if(document.querySelector('#documentShareDialog'))return;
 const dialog=document.createElement('dialog');
 dialog.id='documentShareDialog';dialog.style.cssText='width:min(38rem,94vw);max-height:85vh;overflow:auto;padding:1.3rem';
 dialog.innerHTML='<button type="button" data-close>Close</button><h2>Shared documents</h2><div data-controls></div><p role="status">Loading…</p>';
 document.body.append(dialog);dialog.showModal();dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 const status=dialog.querySelector('[role=status]'),controls=dialog.querySelector('[data-controls]');
 try{
  const resp=await fetch(api,{cache:'no-store'}),d=await resp.json();if(!resp.ok)throw Error(d.error||'Sign in to view shared documents.');
  controls.innerHTML=`<h3>Send a document</h3><form data-sensitive="true"><label>Recipient<select required name="recipient"><option value="">Choose a CRM contact</option>${d.contacts.map(p=>`<option value="${E(p.id)}">${E(p.name)} · ${E(p.role)}</option>`).join('')}</select></label>${file?`<p>${E(file.name)}</p>`:'<label>Document<input required type="file" name="upload"></label>'}<small>Maximum 2 MiB per document.</small><button type="submit" class="primary">Share document</button></form><h3>Shared with me</h3>${d.files.map(f=>`<p><a href="${api}&amp;file=${encodeURIComponent(f.id)}" download>${E(f.name)}</a> · ${E(f.from)}</p>`).join('')||'<p>No documents shared with you yet.</p>'}`;
  status.textContent='';
  controls.querySelector('form').onsubmit=async event=>{
   event.preventDefault();event.stopPropagation();const form=event.currentTarget,send=form.querySelector('button');if(send.disabled)return;
   send.disabled=true;
   try{
    let selected=file;
    if(!selected){const f=form.elements.upload.files[0];if(!f||f.size>2097152)throw Error('Choose a document up to 2 MiB.');const bytes=new Uint8Array(await f.arrayBuffer());let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));selected={name:f.name,data:btoa(str)};}
    const recipient=form.elements.recipient.value,person=d.contacts.find(p=>p.id===recipient);
    const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file:{name:selected.name,data:selected.data},recipient})});
    if(!response.ok)throw Error((await response.json()).error||'Sharing failed.');
    status.textContent='Shared with '+person.name+'.';form.reset();
   }catch(error){status.textContent=error.message;}finally{send.disabled=false;}
  };
 }catch(error){status.textContent=error.message;}
}
const launcher=document.querySelector('[data-document-sharing]');
if(launcher&&!launcher.dataset.bound){
 launcher.dataset.bound='yes';
 launcher.onclick=()=>openDocumentSharing();
 const logout=document.querySelector('#logout');
 if(logout){const sync=()=>launcher.hidden=logout.hidden;new MutationObserver(sync).observe(logout,{attributes:true,attributeFilter:['hidden']});sync();}
}
