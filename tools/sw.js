const version='junction-161-APP_VERSION',urls=CACHE_LIST
// Defer bulky background music loops so first-launch SW install stays light on mobile data.
// They are still cached automatically the first time they are fetched.
const heavy=/^\/audio\/(Main_menu_background_music|gameplay(?: |%20)audio(?: |%20)loop)\.mp3$/
// Pages redirects /index.html to /. Navigations cannot use a redirected
// cached Response, so fetch and store the canonical document directly.
const canonical=path=>path==='/index.html'?'/':path
const precache=urls.filter(u=>!heavy.test(u)).map(canonical)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version)
 for(let i=0;i<precache.length;i+=6)await cache.addAll(precache.slice(i,i+6).map(url=>new Request(url,{cache:'default'})))
})()))
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()}
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('junction-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
async function serve(request,path){
 const cache=await caches.open(version)
 let response=await cache.match(path)
 if(!response){
  response=await fetch(request)
  if(response.ok && response.status===200 && heavy.test(path))cache.put(path,response.clone()).catch(()=>{})
  return response
 }
 // Safari requests byte ranges for locally cached media.
 const range=request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
 if(!range)return response
 const data=await response.blob(),start=Number(range[1]),end=Math.min(range[2]?Number(range[2]):data.size-1,data.size-1)
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+data.size}})
 return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':data.type,'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+data.size,'Accept-Ranges':'bytes'}})
}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/matchmake')||u.pathname.startsWith('/developer')||u.pathname.startsWith('/api/')||u.pathname==='/health')return
 e.respondWith(serve(e.request,canonical(u.pathname)))
})
