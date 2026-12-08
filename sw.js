// Daybook service worker: network-first for the app shell so updates show up immediately,
// falling back to the last cached copy when offline. Never caches Supabase API traffic.
// Also shows task alerts sent as Web Push by the daybook-push Edge Function.
const CACHE='daybook-shell-v2';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest','./icon-192.png','./apple-touch-icon.png']).catch(()=>{})))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('daybook-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  const shell=u.origin===location.origin||u.hostname==='cdn.jsdelivr.net'||u.hostname.endsWith('fonts.googleapis.com')||u.hostname.endsWith('fonts.gstatic.com');
  if(!shell)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
});

// Task alert arrives: {title, body, tag, url, ts}
self.addEventListener('push',e=>{
  let d={};
  try{d=e.data?e.data.json():{}}catch(_){d={body:e.data?e.data.text():''}}
  const title=d.title||'Daybook';
  e.waitUntil(self.registration.showNotification(title,{
    body:d.body||'',tag:d.tag||'daybook',renotify:true,
    icon:'icon-192.png',badge:'icon-192.png',timestamp:d.ts||Date.now(),
    data:{url:d.url||'./'}
  }));
});

// Tap on the notification: focus an open Daybook window, or open one.
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL((e.notification.data&&e.notification.data.url)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if(c.url.startsWith(self.registration.scope)&&'focus' in c)return c.focus()}
    return self.clients.openWindow?self.clients.openWindow(url):undefined;
  }));
});
