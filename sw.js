/* تطبيق ملف الأداء: يعمل دون اتصال، ويجلب أحدث نسخة عند توفر الإنترنت */
const V = "mlf-v153-v110";
const CORE = ["./", "./index.html", "./js/config.js", "./js/live.js?v=95", "./js/cloud.js?v=95", "./welcome.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request;
  /* صور مُرسلة من «مشاركة» في المعرض (أندرويد): تُحفظ مؤقتاً ثم يفتح التطبيق ليقترح التقرير */
  if (r.method === "POST" && new URL(r.url).pathname.endsWith("/share-target")) {
    e.respondWith((async () => { try { const f = await r.formData(), c = await caches.open("share-inbox"); let i = 0;
      for (const file of f.getAll("files")) { if (!file || !file.size) continue; await c.put("./shared/" + Date.now() + "-" + (i++), new Response(file, { headers: { "content-type": file.type || "image/jpeg", "x-name": encodeURIComponent(file.name || "img.jpg") } })); }
    } catch (err) {} return Response.redirect("./index.html?share=1", 303); })());
    return;
  }
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    /* ملفات الموقع: الأحدث من الشبكة أولاً، والمحفوظة عند انقطاع الاتصال */
    e.respondWith(fetch(r.mode === "navigate" ? new Request(r, { cache: "no-cache" }) : r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: r.mode === "navigate" }).then(m => m || (r.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
    return;
  }
  if (/^(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname)) {
    /* المكتبات: من الذاكرة فوراً مع تحديثها في الخلفية */
    e.respondWith(caches.open(V).then(c => c.match(r).then(m => { const f = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => m); return m || f; })));
  }
  /* طلبات قاعدة البيانات والتخزين لا تمر بالذاكرة */
});
/* v110: إشعار مدير النظام بطلب اشتراك جديد */
self.addEventListener("push", e => { let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(Promise.all([self.registration.showNotification(d.title || "ملف الأداء", { body: d.body || "", tag: d.tag || "order", renotify: true, icon: "./icons/icon-192.png", badge: "./icons/icon-192.png", lang: "ar", dir: "rtl", data: { url: d.url || "./admin.html#req" } }),
    self.clients.matchAll({ type: "window" }).then(l => l.forEach(c => c.postMessage({ order: 1 })))])); });
self.addEventListener("notificationclick", e => { e.notification.close(); const u = new URL((e.notification.data || {}).url || "./admin.html#req", self.registration.scope);
  if (u.origin !== location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => { const c = l.find(x => new URL(x.url).pathname === u.pathname); if (c) { c.postMessage({ order: 2 }); return c.focus(); } return self.clients.openWindow(u.href); })); });
