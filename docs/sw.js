// 자동 생성(web/build.mjs) — 버전 3.2.0
const CACHE = "miribogi-3.2.0";
const SHELL = ["./","index.html","app.js","docs.js","web.js","ocr.js","dewarp.js","drag.js","edit.js","editsheet.js","pack.js","pdftext.js","memo.js","hypua.js","touch.js","pdfkey.js","old.js","vendor/xlsx.min.js","style.css","icon.png","icon-192.png","icon-512.png","manifest.webmanifest","vendor/pdf.min.js","vendor/pdf.worker.min.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || e.request.headers.has("range")) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok && res.type === "basic") c.put(e.request, res.clone());
    return res;
  }));
});
