// Caches only the app shell. Requests to Supabase (other origins) are never cached, so no personal data is stored.
const CACHE = "jaapiva-v2-step24";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.json"])));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((x) => x.put("/", c)); return res; })
      .catch(() => caches.match("/")));
    return;
  }
  if (u.pathname.startsWith("/assets/")) {
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => {
      const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); return res; })));
  }
});

// Only generic content is shown outside the signed-in app.
self.addEventListener("push", e => {
  let data = {}; try { data = e.data?.json() || {}; } catch {}
  e.waitUntil(self.registration.showNotification("Jaapiva", { body: "You have a new ride update. Open Jaapiva to view it.", icon: "/icon-192.png", badge: "/icon-32.png", tag: typeof data.id === "string" ? `jaapiva-${data.id}` : "jaapiva-update" }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find(c => new URL(c.url).pathname === "/");
    if (existing) { await existing.focus(); existing.postMessage({ type: "JAAPIVA_OPEN_NOTIFICATIONS" }); }
    else await self.clients.openWindow("/?notifications=1");
  })());
});
