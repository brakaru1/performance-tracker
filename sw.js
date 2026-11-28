/* Service worker: keeps a copy of the app on the phone so it opens with no signal.
   - The app page: try the internet first (so updates arrive), fall back to the saved copy after 3 s or offline.
   - Fonts, icons and library files: use the saved copy, refresh it in the background.
   - Anything else (e.g. the database) is never cached here. The app handles its own offline saving.
   Bump VERSION when you change this file. */
const VERSION = "pt-v2";
const CORE = ["/", "/index.html", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png", "/privacy.html",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js"];
const RUNTIME_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function networkFirst(req) {
  return caches.open(VERSION).then(cache => {
    const net = fetch(req).then(res => { if (res.ok) cache.put("/index.html", res.clone()); return res; });
    const timeout = new Promise(r => setTimeout(r, 3000));
    return Promise.race([net, timeout]).then(res => res || cache.match("/index.html").then(c => c || net))
      .catch(() => cache.match("/index.html"));
  });
}
function staleWhileRevalidate(req) {
  return caches.open(VERSION).then(cache => cache.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
}

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === location.origin) { e.respondWith(networkFirst(req)); return; }
  if (url.origin === location.origin || RUNTIME_HOSTS.includes(url.hostname)) e.respondWith(staleWhileRevalidate(req));
});
