// Generic only: no caching, no remote code, no client data in the payload.
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('Gryn Index',{body:'You have new CRM activity. Open your portal to review it.',tag:'gryn-update',icon:'/gryn-app-192-r122.png',renotify:false}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
 const path=self.location.hostname.startsWith('gryn-agent-student')||self.location.hostname.startsWith('gryn-index')?'/':'/dashboard.html';
 const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const existing=list.find(c=>new URL(c.url).origin===self.location.origin&&new URL(c.url).pathname===path);
 if(existing)return existing.focus();
 return self.clients.openWindow(new URL(path,self.location.origin).href);
 })());
});


// Installable CRM: all authenticated pages and API requests stay network-only.
// No CRM data, documents, session responses or HTML are stored in CacheStorage.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||request.mode!=='navigate'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 event.respondWith(fetch(request).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GII CRM — Offline</title><body style="margin:0;background:#21132f;color:white;font:16px system-ui;display:grid;place-items:center;min-height:100vh"><main style="max-width:420px;padding:24px"><h1>GII CRM</h1><p>You are offline. Reconnect to access your secure workspace.</p><a href="/" style="color:white">Try again</a></main></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
