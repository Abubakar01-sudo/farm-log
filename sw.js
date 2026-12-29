const PREFIX='farmlog-shell-'+self.registration.scope+'-';
const CACHE=PREFIX+'v44';
// Pages redirects index.html to the scope root. A redirected response
// cannot satisfy a browser navigation intercepted by the worker.
const files=['./','welcome.js','welcome.css','responsive.css','ops.css','ops.js','workday.js','workday.css','orchard.css','staff.css','modes.js','eggs.js','staff.js','ui.js','broilers.js','growth.js','briefing.js','push.js','weather.js','trade.js','trade.css','insights.js','insights.css','executive.js','executive.css','planner.js','planner.css','towns.json','mark.svg','offline.js','supabase-2.45.0.js','hens.jpg','manifest.webmanifest','fl-a-192.png','fl-a-512.png','fl-a-mask-192.png','fl-a-mask-512.png','fl-a-180.png'];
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

self.addEventListener('push',event=>{
  let data={};
  try{data=event.data?.json()||{}}catch{}
  const heat=data.mode==='heat',urgent=heat||data.mode==='urgent',ha=data.lang==='ha';
  const body=heat?(ha?'Ana sa ran zafi. Duba ruwa da iska a gidan kaji.':'Heat risk forecast. Check water and airflow in the poultry house.'):ha?(urgent?'Akwai gargadi mai muhimmanci. Duba rahoton gona.':'Duba rahoton gona na yau.'):
    (urgent?'A priority alert needs your attention. Open your daily briefing.':'Open your daily briefing to review farm alerts.');
  event.waitUntil(self.registration.showNotification('Farm Log',{body,tag:'farm-log-briefing',renotify:urgent,
    icon:new URL('fl-a-192.png',self.registration.scope).href}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window'});
    const existing=tabs.find(c=>new URL(c.url).origin===self.location.origin);
    if(existing){await existing.focus();existing.postMessage({type:'brief-request'});return}
    await self.clients.openWindow(self.registration.scope+'#briefing');
  })());
});
