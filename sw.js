/* Offline support. Bump VERSION whenever any app file changes so phones pick up the update. */
const VERSION='gym-tracker-2.11.0';
const ASSETS=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>Promise.all(ASSETS.map(a=>c.add(a).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
/* Pages: network first (so updates arrive), falling back to the cache after 3 s or when offline — gyms often have poor signal.
   Everything else: cache first. */
self.addEventListener('fetch',e=>{
  const req=e.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin) return;
  if(req.mode==='navigate'){
    e.respondWith(new Promise(resolve=>{
      let settled=false;
      const fallback=()=>caches.match(req).then(r=>r||caches.match('index.html')).then(r=>{ if(!settled&&r){ settled=true; resolve(r); } });
      const t=setTimeout(fallback,3000);
      fetch(req).then(res=>{
        clearTimeout(t);
        if(res.ok){ const copy=res.clone(); caches.open(VERSION).then(c=>c.put(req,copy)); }
        if(!settled){ settled=true; resolve(res); }
      }).catch(()=>{ clearTimeout(t); fallback().then(()=>{ if(!settled){ settled=true; resolve(Response.error()); } }); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(r=>r||fetch(req).then(res=>{
    if(res.ok){ const copy=res.clone(); caches.open(VERSION).then(c=>c.put(req,copy)); }
    return res;
  })));
});
/* The page asks which version is installed, so it can offer a reload when a newer one has arrived. */
self.addEventListener('message',e=>{ if(e.data==='version'&&e.source) e.source.postMessage({version:VERSION}); });
