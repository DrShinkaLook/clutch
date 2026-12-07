// Clutch service worker: makes the site installable and opens the home page offline.
// Pages load from the network first, so a new deploy shows up right away. API calls are never cached.
const CACHE = "clutch-v10";
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/r/")) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { if (res.ok && e.request.mode === "navigate") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/", copy)); } return res; })
      .catch(() => caches.match(e.request).then((m) => m || caches.match("/")))
  );
});
