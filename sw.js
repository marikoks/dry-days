const prefix = "dry-days-shell-";
const version = prefix + "1";
const assets = [
  "./",
  "index.html",
  "style.css",
  "app.mjs",
  "core.mjs",
  "store.mjs",
  "lake.svg",
  "192.png",
  "512.png",
  "apple.png",
  "app.webmanifest",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          assets.map((path) => new Request(path, { cache: "reload" })),
        ),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(e.request, { ignoreSearch: true })) ||
          fetch(e.request),
      ),
  );
});
