// 每次发布修改版本号。缓存名和请求拦截都限于本应用的目录。
const root = self.registration.scope;
const prefix = 'ai-study-lab:' + root + ':';
const cacheName = prefix + '20261217-2';
const assets = ['index.html','style.css','course.js','art.js','app.js','progress.js','config.js','vendor/auth.js','study.js','offline.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-180.png'].map(s=>new URL(s,root).href);
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const name of await caches.keys()) {
    if(name.startsWith(prefix) && name!==cacheName) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('message', event=>{
  if(event.data==='activate-update') event.waitUntil(self.skipWaiting());
  if(event.data==='check-offline') event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const ready=(await Promise.all(assets.map(a=>cache.match(a)))).every(Boolean);
    event.ports[0]?.postMessage({ready,version:cacheName.slice(prefix.length)});
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  u.hash='';u.search='';
  const key=u.href===root ? assets[0] : u.href;
  if(!assets.includes(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(key);
    if(cached)return cached;
    const response=await fetch(key);
    if(response.ok)await cache.put(key,response.clone());
    return response;
  })());
});
