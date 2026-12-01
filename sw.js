// Offline-Unterstützung: eigene Dateien zuerst aus dem Netz (damit Updates sofort ankommen), sonst aus dem Cache.
const V = 'vocablo-202612012058';
const CORE = ["./","./index.html","./styles.css?v=202612012058","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./js/1.js?v=202612012058","./js/2.js?v=202612012058","./js/3.js?v=202612012058","./js/4.js?v=202612012058","./js/5.js?v=202612012058","./js/6.js?v=202612012058","./js/7.js?v=202612012058","./js/8.js?v=202612012058","./js/9.js?v=202612012058"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vocablo-') && k !== V && k !== 'vocablo-ext').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)).then(r => r || Response.error())));
  } else if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|www\.gstatic\.com)$/.test(url.hostname)) {
    e.respondWith(caches.open('vocablo-ext').then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
      return hit || net;
    }));
  }
});
