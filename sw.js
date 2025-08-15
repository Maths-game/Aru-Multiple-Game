const CACHE="aru-multi-v1";
const FILES=["./","./index.html","./math.html","./reading.html","./puzzles.html","./game.html","./progress.html","./settings.html","./styles.css","./aru.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install", e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))); });
self.addEventListener("activate", e=>{ e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))); });
self.addEventListener("fetch", e=>{ e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(net=>{ if(e.request.method==="GET"){ const copy=net.clone(); caches.open(CACHE).then(c=>c.put(e.request, copy)); } return net; }).catch(()=>caches.match("./index.html")))); });