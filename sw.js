/* تطبيق ملف الأداء: يعمل دون اتصال، ويجلب أحدث نسخة عند توفر الإنترنت */
const V = "mlf-v1";
const CORE = ["./", "./index.html", "./js/config.js", "./js/cloud.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    /* ملفات الموقع: الأحدث من الشبكة أولاً، والمحفوظة عند انقطاع الاتصال */
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: r.mode === "navigate" }).then(m => m || (r.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
    return;
  }
  if (/^(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname)) {
    /* المكتبات: من الذاكرة فوراً مع تحديثها في الخلفية */
    e.respondWith(caches.open(V).then(c => c.match(r).then(m => { const f = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => m); return m || f; })));
  }
  /* طلبات قاعدة البيانات والتخزين لا تمر بالذاكرة */
});
