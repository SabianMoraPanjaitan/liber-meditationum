// Offline support: app files are cached on install; Google Fonts are cached the first time they load.
const CACHE = "liber-v5";
const SHELL = [
  "./", "index.html", "style.css?v=5", "app.js?v=5", "manifest.json", "assets/favicon.ico",
  "assets/cover.webp", "assets/paper.webp", "assets/desk.webp",
  "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (url.origin !== location.origin && !isFont) return;
  // network first (so updates arrive), fall back to cache when offline
  e.respondWith(
    fetch(req, url.origin === location.origin ? { cache: "no-store" } : {}).then(res => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
