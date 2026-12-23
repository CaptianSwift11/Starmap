const cacheName='starmap-player-v1' // Same offline store for previously paired players.
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.add('/')).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.mode==='navigate'&&new URL(e.request.url).pathname==='/'){
  e.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   try{
    const response=await fetch(e.request,{signal:AbortSignal.timeout(3500)})
    if(response.ok){await cache.put('/',response.clone());return response}
   }catch{}
   return await cache.match('/')||await caches.match('/')
  })())
 }
})
