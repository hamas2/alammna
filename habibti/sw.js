const CACHE = "habibti-v1";
const FONTS = [
  "fonts/ruqaa-700.woff2",
  "fonts/ruqaa-400.woff2",
  "fonts/amiri-400.woff2",
  "fonts/amiri-700.woff2",
  "fonts/plex-400.woff2",
  "fonts/plex-500.woff2",
  "fonts/ruqaa-latin-400.woff2"
];
const ASSETS = ["./", "index.html", "style.css", "config.js", "app.js", "galaxy.js", "fireworks.js", ...FONTS];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/fonts/")) {
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok) { const cl = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cl)); }
        return res;
      }))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res.ok) { const cl = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cl)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
