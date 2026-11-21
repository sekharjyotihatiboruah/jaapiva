// Caches only the app shell. Requests to Supabase (other origins) are never cached, so no personal data is stored.
const CACHE = "jaapiva-v2";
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
