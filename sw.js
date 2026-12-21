const PREFIX='farmlog-shell-'+self.registration.scope+'-';
const CACHE=PREFIX+'v13';
// Pages redirects index.html to the scope root. A redirected response
// cannot satisfy a browser navigation intercepted by the worker.
const files=['./','welcome.js','welcome.css','responsive.css','ui.js','briefing.js','mark.svg','offline.js','supabase-2.45.0.js','hens.jpg','manifest.webmanifest','hen-192.png','hen-512.png','hen-mask-192.png','hen-mask-512.png','hen-touch.png'];
const urls=files.map(f=>new URL(f,self.registration.scope).href);
const pages=[urls[0],new URL('index.html',self.registration.scope).href];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload',redirect:'error'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  const target=e.request.mode==='navigate'&&pages.includes(url.origin+url.pathname)?urls[0]:e.request.url;
  if(!urls.includes(target))return;
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(target))||fetch(e.request)));
});
