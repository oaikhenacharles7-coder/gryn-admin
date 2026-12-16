// Generic only: no caching, no remote code, no client data in the payload.
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('Gryn Index',{body:'You have new CRM activity. Open your portal to review it.',tag:'gryn-update',icon:'/brand-logo.png',renotify:false}));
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
