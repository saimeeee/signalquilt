const CACHE = "signal-quilt-studio-v3";
const SHELL = ["./", "./index.html", "./style.css", "./engine.js", "./postcard.js", "./studio.js"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("signal-quilt-studio-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  const inShell = SHELL.some(path => new URL(path, self.registration.scope).pathname === url.pathname);
  if (!inShell) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(url.pathname, { ignoreSearch: true });
    return saved || fetch(event.request);
  }));
});
