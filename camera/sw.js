// This worker only owns the camera subdirectory. The URL key never goes into caches.
const prefix='ce-photo-shell-v2-';
const version='aa7a6add0366535620dc';
const hashes={"index.html": "0fecc348974835628c5763421ae25dc633bf6dab7c06e6d545534dd37ac8ce77", "icon.svg": "beca1051436829b76b65cdb424eb73b385441524cf1b6fb61e7a0ce95133c2cc", "app.webmanifest": "5e98995d01753251cdb4eebf13075ea936a8e23c1fe3a8168206570fb3bc3908", "camera-192.png": "e4cb97ae439b11f015163db719fe924b2134c9e14c24f8b170f35ef8ea4afa45", "camera-512.png": "e2193cba90675ab0ffd21cd599796d49abbc0224231bbceeb8667d17817b48d8"};
// Only the photo exporter supplies these encrypted parts. Other guides use the same template.
const upgrade={"cache": "ce-photo-parts-v2-aa7a6add0366535620dc", "files": {"aa7a6add0366535620dc-00.bin": "fdb030da1003795e022eef4b4a98297d16f57fa5f7d83620fae1845da7b34439", "aa7a6add0366535620dc-01.bin": "cb100f2a4b2717fe5c716e9d822816a7482e04cc86d64b59a050914ee55bced5", "aa7a6add0366535620dc-02.bin": "836466af9ef043e3788596b0441f43d31f6bc692dd94fb88219394b0589ef00b", "aa7a6add0366535620dc-03.bin": "e714658b89dc35734282f533bdccbed5090af86d32ea452f5872b267ff9698ac", "aa7a6add0366535620dc-04.bin": "125afcd74d3e93404cb97ba228045d343411e437bb68e968c88d8da63a92e053", "aa7a6add0366535620dc-05.bin": "64c99d48ee4a33c609df1e02c0991a6202b27149d370d07fdbe1a837eb7c131e", "aa7a6add0366535620dc-06.bin": "3b6a356adc79546a8542d169ba51f20c3d2ee2489565baf40ab7cf788518a5f5", "aa7a6add0366535620dc-07.bin": "276df0d2b319060fc4bc856241bb83d6e79f528ea3bb426b8dec7b2d152ab89d", "aa7a6add0366535620dc-08.bin": "f58d85ae54bac32d5cf54dfcd6a8c2598bb9b02a40cc47813db244f7be561bf0", "aa7a6add0366535620dc-09.bin": "66b098af1e57912b42287d351ba60761bf2159107a2847630090f67ccb3c8a17", "aa7a6add0366535620dc-10.bin": "d2c59db0aaacdd4c73c2aef5d3e9be844545fb0d89397cd9fd891dbce7702c50", "aa7a6add0366535620dc-11.bin": "5e3305836e134dd48ee53a5f3ac6e718dde83beed70fc51c5155cdf0c656c84d"}};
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
