// Email content is rendered in a sandbox without scripts, forms or CRM origin access.
const tags = new Set('a p div center font span br hr strong b i em u s small sup sub h1 h2 h3 h4 h5 h6 blockquote pre code ol ul li table caption colgroup col thead tbody tfoot tr td th figure figcaption img'.split(' '));
const discard = new Set('head style script iframe form input button video audio object embed link meta svg math template base noscript'.split(' '));
const attributes = ['class','id','align','valign','dir','lang','width','height','bgcolor','border','cellpadding','cellspacing','colspan','rowspan','color','face','size','alt','title'];
const properties = ('color background-color background-position background-repeat background-size font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration text-transform vertical-align white-space overflow-wrap word-break width max-width min-width height max-height box-sizing display border-collapse border-spacing table-layout list-style-type').split(' ');
for(const side of ['top','right','bottom','left']){
 properties.push('padding-'+side,'margin-'+side);
 for(const name of ['width','style','color'])properties.push('border-'+side+'-'+name);
}
for(const corner of ['top-left','top-right','bottom-left','bottom-right'])properties.push('border-'+corner+'-radius');

function absoluteURL(value, protocols){
 try{
  const url=new URL(value);
  if(protocols.includes(url.protocol)&&!url.username&&!url.password)return url.href;
 }catch{}
 return '';
}

function formatMessage(message,loadPictures){
 const source=document.implementation.createHTMLDocument('');
 source.documentElement.innerHTML=message.html;
 const doc=document.implementation.createHTMLDocument('');
 const policy=doc.createElement('meta');
 policy.httpEquiv='Content-Security-Policy';
 policy.content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"+(loadPictures?' https:':'')+"; base-uri 'none'; form-action 'none'";
 doc.head.prepend(policy);
 const privacy=doc.createElement('meta');privacy.name='referrer';privacy.content='no-referrer';doc.head.append(privacy);
 let remote=false;
 const embedded=new Map((message.attachments||[]).filter(f=>f.cid&&f.data&&['image/png','image/jpeg','image/gif','image/webp'].includes(f.preview)).map(f=>[f.cid,f]));
 function picture(raw){
  if(!raw)return '';
  if(/^cid:/i.test(raw)){
   let id=raw.slice(4);try{id=decodeURIComponent(id);}catch{}
   const f=embedded.get(id.replace(/^<|>$/g,''));return f?'data:'+f.preview+';base64,'+f.data:'';
  }
  if(/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(raw))return raw;
  const url=absoluteURL(raw,['https:']);if(url)remote=true;
  return loadPictures?url:'';
 }
 function copyStyle(from,to){
  for(const prop of properties){
   const value=from.getPropertyValue(prop);
   if(value&&!/[\\@]|(?:url|var|image|attr)\s*\(/i.test(value))to.setProperty(prop,value,from.getPropertyPriority(prop));
  }
  const bg=from.backgroundImage?.match(/^url\(["']?(.+?)["']?\)$/i);
  if(bg){const url=picture(bg[1]);if(url)to.backgroundImage='url('+JSON.stringify(url)+')';}
 }
 function decorate(from,to){
  for(const name of attributes)if(from.hasAttribute(name))to.setAttribute(name,from.getAttribute(name));
  const bg=picture(from.getAttribute('background'));
  if(bg)to.style.backgroundImage='url('+JSON.stringify(bg)+')';
  copyStyle(from.style,to.style);
 }
 function append(parent,node,depth){
  if(node.nodeType===3){parent.append(doc.createTextNode(node.data));return;}
  if(node.nodeType!==1||depth>100||discard.has(node.localName)||node.namespaceURI!=='http://www.w3.org/1999/xhtml')return;
  let target=parent;
  if(tags.has(node.localName)){
   target=doc.createElement(node.localName);decorate(node,target);parent.append(target);
   if(node.localName==='img'){const url=picture(node.getAttribute('src'));if(url){target.src=url;target.referrerPolicy='no-referrer';}}
   if(node.localName==='a'){const url=absoluteURL(node.getAttribute('href'),['https:','http:','mailto:']);if(url){target.href=url;target.target='_blank';target.rel='noopener noreferrer';target.title=url;}}
  }
  for(const child of node.childNodes)append(target,child,depth+1);
 }
 function rulesText(rules,depth=0){
  if(depth>4)return '';
  let css='';
  for(const rule of rules){
   if(rule.type===CSSRule.STYLE_RULE){
    const clean=doc.createElement('span');copyStyle(rule.style,clean.style);
    if(clean.style.length)css+=rule.selectorText+'{'+clean.style.cssText+'}';
   }else if(rule.type===CSSRule.MEDIA_RULE)css+='@media '+rule.conditionText+'{'+rulesText(rule.cssRules,depth+1)+'}';
  }
  return css;
 }
 let css='html,body{margin:0}body{font:16px/1.45 Arial,sans-serif;color:#202124;background:white;overflow-wrap:anywhere}img,table{max-width:100%}img{object-fit:contain}pre{white-space:pre-wrap}';
 for(const style of source.querySelectorAll('style')){
  try{const sheet=new CSSStyleSheet();sheet.replaceSync(style.textContent);css+=rulesText(sheet.cssRules);}catch{}
 }
 const style=doc.createElement('style');style.textContent=css.replaceAll('<','\\3c ');doc.head.append(style);
 decorate(source.body,doc.body);
 for(const node of source.body.childNodes)append(doc.body,node,0);
 return {html:'<!doctype html>'+doc.documentElement.outerHTML,remote,hasBody:!!(doc.body.textContent.trim()||doc.body.querySelector('img,[style*="background-image"]')||remote)};
}

export function showMailBody(container,message){
 if(!message.html)return;
 const initial=formatMessage(message,false);
 if(!initial.hasBody)return;
 const frame=document.createElement('iframe');
 frame.className='mail-layout';frame.title='Formatted email message';
 frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
 frame.referrerPolicy='no-referrer';frame.srcdoc=initial.html;
 const plain=document.createElement('div');plain.className='mail-plain';plain.textContent=container.textContent;
 container.replaceChildren(plain,frame);
 if(initial.remote){
  const button=document.createElement('button');button.type='button';button.className='mail-pictures';
  button.textContent='Load sender’s pictures';button.title='Loads images from external websites for this message.';
  button.onclick=()=>{frame.srcdoc=formatMessage(message,true).html;button.remove();};
  container.insertBefore(button,frame);
 }
}
