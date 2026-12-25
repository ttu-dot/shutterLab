const VERSION='4';
const base=self.registration.scope,prefix='shutter-lab:'+base+':',name=prefix+VERSION;
const paths=['index.html','styles.css?v=4','app.js?v=4','calculator.mjs?v=4','offline.js?v=4','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon-180.png'];
const integrity={"index.html": "sha256-VNthPN0hXHhZJUctdZLnBDd2zAuOf80G3r4mTTBragg=", "styles.css?v=4": "sha256-WuPsQQ8mToqswDcsLD9h0ucQV7XwY1uguhXLYTZCKc4=", "app.js?v=4": "sha256-MA2RR3Fet047JXZOr94pLSQfJ9z0jnZamFwQ8dK5f+8=", "calculator.mjs?v=4": "sha256-u7pMvbIiK77ZGGGtjHHJTLVRVNVhVeo4DfRzJFnsbs8=", "offline.js?v=4": "sha256-hwazl4i7QwXNp5UCHUuF/q2XzpYBBRVsbTqrQs0rr38=", "manifest.webmanifest": "sha256-ZE1cru6AlyDaM8ujtIwRRSfK0QDHAAfD1laOL2Xhlwc=", "icons/icon-192.png": "sha256-7GyUgXdOxokdHepV1HNDfaBsM+DLS+btglV8NMsnX0E=", "icons/icon-512.png": "sha256-FCJIOWF2Jgz6E/OrJGWe2dl+myE2Pp5x6Lijse8k1NE=", "icons/icon-maskable-512.png": "sha256-FCJIOWF2Jgz6E/OrJGWe2dl+myE2Pp5x6Lijse8k1NE=", "icons/apple-touch-icon-180.png": "sha256-U2FN9kbZ24fgqhLzhUDU5GRHiTPl6gvdBOMnJ7PAFPQ="}; // release hashes
const urls=paths.map(p=>new URL(p,base).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name);
  await cache.addAll(urls.map((url,i)=>new Request(url,{cache:'reload',integrity:integrity[paths[i]]})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  // Existing tabs already loaded their modules. Versioned resource requests
  // from such tabs retain their own cache while clients are open.
  const clients=await self.clients.matchAll({includeUncontrolled:true});
  if(!clients.some(c=>c.url.startsWith(base))){
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
  }
  await self.clients.claim();
})()));
const clientVersions=new Map();
async function clearUnused(){
  const tabs=(await self.clients.matchAll({includeUncontrolled:true})).filter(c=>c.url.startsWith(base));
  if(tabs.some(tab=>!clientVersions.has(tab.id)))return;
  const live=new Set([name,...tabs.map(tab=>prefix+clientVersions.get(tab.id))]);
  // Only collect older releases. A newer worker may be installing or waiting.
  for(const key of await caches.keys()){
    if(key.startsWith(prefix)&&Number(key.slice(prefix.length))<Number(VERSION)&&!live.has(key))await caches.delete(key);
  }
}
self.addEventListener('message',event=>{
  if(event.data==='ACTIVATE')event.waitUntil(self.skipWaiting());
  if(event.data?.type==='STATUS')event.waitUntil((async()=>{
    const cache=await caches.open(name);
    clientVersions.set(event.source.id,event.data.version);
    await clearUnused();
    const complete=(await Promise.all(urls.map(url=>cache.match(url)))).every(Boolean);
    event.ports[0]?.postMessage({version:VERSION,complete});
  })());
});
self.addEventListener('fetch',event=>{
  const {request}=event,url=new URL(request.url);
  if(request.method!=='GET'||!url.href.startsWith(base))return;
  const entry=request.mode==='navigate'&&(url.pathname===new URL(base).pathname||url.pathname===new URL(urls[0]).pathname);
  const version=url.searchParams.get('v');
  if(!entry&&!urls.includes(url.href)&&!version)return;
  event.respondWith((async()=>{
    const key=version?prefix+version:name;
    const cached=await caches.match(entry?urls[0]:request,{cacheName:key});
    return cached||fetch(request);
  })());
});
