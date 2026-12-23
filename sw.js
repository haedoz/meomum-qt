const CACHE="shh-diary-v250";
const ASSETS=[".","index.html","styles.css?v=249","app.js?v=249","manifest.webmanifest","icon-192.png?v=249","default-profile.png?v=249","privacy.html","terms.html"];
self.addEventListener("install",e=>{
  e.waitUntil(
    caches.open(CACHE)
      .then(c=>Promise.allSettled(ASSETS.map(u=>fetch(u,{cache:"reload"}).then(r=>{if(r&&r.ok)return c.put(u,r)}))))
      .then(()=>self.skipWaiting())
  );
});
self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys()
      .then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return; // GitHub API 등 외부 요청은 그대로 통과
  // 네트워크 우선 + HTTP 캐시 우회(no-cache: 서버에 재검증) → 새 파일이 바로 반영됨
  const net=req.mode==="navigate"
    ? fetch(req.url,{cache:"no-cache"})
    : fetch(req,{cache:"no-cache"});
  e.respondWith(
    net.then(r=>{
      if(r&&r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(req,copy))}
      return r;
    }).catch(()=>caches.match(req,{ignoreSearch:true}))
  );
});
