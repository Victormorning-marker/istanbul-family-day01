// This worker only owns the handbook subdirectory. The URL key never goes into caches.
const prefix='ce-handbook-shell-v1-';
const version='abd0853385584d7236de';
const hashes={"index.html": "bddb7f4340ac96979af94cc3ea2ba1dab86fcea67547dc9d3fa06c400f58183e", "compass.svg": "9ae8831901e1c708e7e12a5e6574a92b296370b265966278a6d9e74da1935023", "app-192.png": "5f089fba8a731bc19439e3bed2f7d0ab4517ad396e35e771102b13993c4fd12d", "app-512.png": "f4098641bdaa9a048e3061355ef14803c26fcd7351671e4ae78408b27acf6aed", "apple-touch-icon.png": "0d4d5cd5bbc08e52bb89910e1ca89ff94b4b66542a1fb1dc4f2c37649deb4f6a", "app.webmanifest": "bdd71e228da45fb2a97e92a8df55184bd2fbfe021d773e81dcf5d1de8b024b4d"};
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
