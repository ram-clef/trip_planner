// Bump VERSION whenever you change any file, so installed apps pick up the update.
const VERSION = "trailmate-v4";
const FILES = ["./","index.html","styles.css","tips.js","lists.js","scenes.js","app.js","manifest.webmanifest",
  "vendor/jspdf.umd.min.js","vendor/jspdf.plugin.autotable.min.js",
  "icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith("trailmate-") && n !== VERSION).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c =>
    (await c.match(e.request, {ignoreSearch:true})) || fetch(e.request).catch(() => c.match("index.html"))));
});
