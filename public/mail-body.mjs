// Rebuild the message from an inert template. Only local raster images enter the reader.
export function showMailBody(container,message){
 if(!message.html)return;
 const template=document.createElement('template');template.innerHTML=message.html;
 const allowed=new Set('p div span br hr strong b i em u h1 h2 h3 h4 h5 h6 blockquote pre code ol ul li table thead tbody tfoot tr td th figure figcaption'.split(' '));
 const skip=new Set('style script iframe form input video audio object embed link meta svg math template'.split(' '));
 const images=new Map((message.attachments||[]).filter(f=>f.cid&&['image/png','image/jpeg','image/gif','image/webp'].includes(f.preview)).map(f=>[f.cid,f]));
 function append(parent,node){
  if(node.nodeType===3){parent.append(document.createTextNode(node.data));return;}
  const name=node.localName;if(!name||skip.has(name))return;
  if(name==='img'){const src=node.getAttribute('src')||'',f=src.startsWith('cid:')&&images.get(src.slice(4));
   if(f){const img=document.createElement('img');img.alt=node.getAttribute('alt')||f.name;img.src='data:'+f.preview+';base64,'+f.data;parent.append(img);}
   else if(node.getAttribute('alt'))parent.append(document.createTextNode(node.getAttribute('alt')));return;
  }
  let target=parent;
  if(allowed.has(name)){target=document.createElement(name);parent.append(target);}
  for(const child of node.childNodes)append(target,child);
  if(name==='a'){try{const url=new URL(node.getAttribute('href'));if(['http:','https:'].includes(url.protocol)){const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' ('+url.hostname+')';parent.append(link);}}catch{}}
 }
 const body=document.createElement('div');body.className='mail-formatted';
 for(const node of template.content.childNodes)append(body,node);
 if(body.textContent.trim()||body.querySelector('img'))container.replaceChildren(body);
}
