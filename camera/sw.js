// This worker only owns the camera subdirectory. The URL key never goes into caches.
const prefix='ce-photo-shell-v1-';
const version='c619feb6789e49658173';
const hashes={"index.html": "fd38d628844dfd0ecebc259225497d50339b4e589384cc7a60ee9564e68c6c65", "icon.svg": "beca1051436829b76b65cdb424eb73b385441524cf1b6fb61e7a0ce95133c2cc", "app.webmanifest": "5e98995d01753251cdb4eebf13075ea936a8e23c1fe3a8168206570fb3bc3908", "camera-192.png": "e4cb97ae439b11f015163db719fe924b2134c9e14c24f8b170f35ef8ea4afa45", "camera-512.png": "e2193cba90675ab0ffd21cd599796d49abbc0224231bbceeb8667d17817b48d8"};
const base=self.registration.scope;
const absolute=file=>new URL(file,base).href;
const entry=absolute('index.html');
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(prefix+version);
  await Promise.all(Object.entries(hashes).map(async([file,sha])=>{
    const r=await fetch(absolute(file),{cache:'reload',redirect:'error'});
    if(!r.ok)throw Error('missing '+file);
    const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
    if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==sha)throw Error('different '+file);
    await cache.put(absolute(file),r);
  }));
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET')return;
  const clean=url.origin+url.pathname;
  const id=clean===base?entry:clean;
  if(!Object.keys(hashes).some(f=>absolute(f)===id))return;
  event.respondWith((async()=>{
    const cache=await caches.open(prefix+version);
    return await cache.match(id)||fetch(event.request);
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='version'&&event.ports[0])event.ports[0].postMessage(version);
});
