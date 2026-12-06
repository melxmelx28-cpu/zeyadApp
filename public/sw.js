/* zeyadApp service worker — offline shell + runtime asset cache */
const VERSION = "zeyadapp-v1";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // never cache app APIs or cross-origin requests (audio streams handled by the media stack)
  if (url.pathname.startsWith("/api/") || url.origin !== self.location.origin) return;

  // navigation: network first, fall back to cached "/" so the app opens offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/"))
        )
    );
    return;
  }

  // static assets (js/css/svg/fonts): cache-first with background refresh
  if (url.pathname.startsWith("/_next/static") || /\.(?:css|js|svg|png|woff2?|ico)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => hit);
        return hit || fetchPromise;
      })
    );
  }
});
