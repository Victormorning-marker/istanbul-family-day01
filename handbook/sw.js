// This worker only owns the handbook subdirectory. The URL key never goes into caches.
const prefix='ce-handbook-shell-v1-';
const version='e98628cb2ba626577b5a';
const hashes={"index.html": "5f4b274168529aeee1bb35977f7993dfd15f1c79adf7d5ea75ad4eba8c326a50", "compass.svg": "9ae8831901e1c708e7e12a5e6574a92b296370b265966278a6d9e74da1935023", "app-192.png": "5f089fba8a731bc19439e3bed2f7d0ab4517ad396e35e771102b13993c4fd12d", "app-512.png": "f4098641bdaa9a048e3061355ef14803c26fcd7351671e4ae78408b27acf6aed", "apple-touch-icon.png": "0d4d5cd5bbc08e52bb89910e1ca89ff94b4b66542a1fb1dc4f2c37649deb4f6a", "app.webmanifest": "bdd71e228da45fb2a97e92a8df55184bd2fbfe021d773e81dcf5d1de8b024b4d"};
// Only the photo exporter supplies these encrypted parts. Other guides use the same template.
const upgrade={"cache": "ce-handbook-parts-v1-e98628cb2ba626577b5a", "files": {"e98628cb2ba626577b5a-00.bin": "f20961716526c2c50e86124624468e33aa105c41d7ef651cbe3d5c76b05209c1", "e98628cb2ba626577b5a-01.bin": "e41bd377697a6048e7179f19b3af0cdfbe1ef3b0e0ec279a37f30778708d5ce8", "e98628cb2ba626577b5a-02.bin": "4c5dfb9ba2ffb5316c48ac99499fc9b20981cd75b0455cb030b31cb060b397a0", "e98628cb2ba626577b5a-03.bin": "e7edaf505d5ca0b52bc95c00f716e04e988c128850ddb70b24c5349b228dba9d", "e98628cb2ba626577b5a-04.bin": "a8d9b37d9e053e35baa5760a6b8b7813424f46a11db996fc79131547a5f9335d", "e98628cb2ba626577b5a-05.bin": "7d9eddf15d6a49ff93ea33e6baffe9ce68b48acce725f7077914a627e36fa88e", "e98628cb2ba626577b5a-06.bin": "f3ce7c438b3219c967be9b16ff91eff6e08e45ac2bc6b903690832b73a548999", "e98628cb2ba626577b5a-07.bin": "dd862f72f33ff03150e388a1e556d92669fb53b9934b58720a150ef9f60c467a"}};
const base=self.registration.scope;
const absolute=file=>new URL(file,base).href;
const entry=absolute('index.html');
async function verified(cache,file,sha){
  const r=await fetch(absolute(file),{cache:'reload',redirect:'error'});
  if(!r.ok)throw Error('missing '+file);
  const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==sha)throw Error('different '+file);
  await cache.put(absolute(file),r);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // Do not replace a working offline guide with a shell whose photos still need the network.
  if(upgrade && self.registration.active){
    const parts=await caches.open(upgrade.cache);
    const files=Object.entries(upgrade.files);
    for(let i=0;i<files.length;i+=3){
      await Promise.all(files.slice(i,i+3).map(([file,sha])=>verified(parts,file,sha)));
    }
  }
  const cache=await caches.open(prefix+version);
  await Promise.all(Object.entries(hashes).map(([file,sha])=>verified(cache,file,sha)));
  if(upgrade && self.registration.active)await self.skipWaiting();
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
