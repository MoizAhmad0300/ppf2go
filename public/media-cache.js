const cacheName='ppf2go-playback-v4'
const maxItems=120
const mediaPath=/^\/studio\/playback-v4\/[-a-z]+-(?:quick-)?\d{2}\.webp$/

self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys()
 await Promise.all(names.filter(name=>name.startsWith('ppf2go-playback-')&&name!==cacheName)
  .map(name=>caches.delete(name)))
 await self.clients.claim()
})()))

self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!mediaPath.test(url.pathname))return
 let store
 let write=Promise.resolve()
 const response=(async()=>{
  try{
   store=await caches.open(cacheName)
   const cached=await store.match(event.request)
   if(cached)return cached
  }catch{}
  const live=await fetch(event.request)
  if(live.ok&&store){
   write=store.put(event.request,live.clone()).then(async()=>{
    const keys=await store.keys()
    if(keys.length>maxItems)await Promise.all(keys.slice(0,keys.length-maxItems).map(key=>store.delete(key)))
   }).catch(()=>{})
  }
  return live
 })()
 event.respondWith(response)
 event.waitUntil(response.then(()=>write).catch(()=>{}))
})
