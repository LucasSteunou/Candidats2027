// Both values are filled in at build time (see `precache` in vite.config.js).
const VERSION = "__VERSION__";
const PRECACHE = ["__PRECACHE__"];

const CACHE = `presidentielle2027-${VERSION}`;

// Everything is cached at the first visit, so any fiche opens offline. No skipWaiting: a page left open keeps
// the files it was built with, and the next visit gets the new ones.
self.addEventListener("install", (event) => {
  // `reload`: right after a release, the browser's own cache may still hold the previous index.html.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;

  if (request.mode === "navigate") {
    // The page first from the network, to show the latest content; from the cache when offline.
    event.respondWith(fetch(request).catch(() => caches.match(self.registration.scope)));
    return;
  }
  // File names carry a hash of their content: a cached one is never out of date.
  event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
});
