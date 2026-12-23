// Keeps every file of the published app, so it opens without a network once it has been opened once. The list and
// its version are written by publish into service-worker-files.js; a new version replaces the old copy.
importScripts('service-worker-files.js');

self.addEventListener('install', event => {
  event.waitUntil(caches.open(EIAIO_VERSION).then(cache => cache.addAll(EIAIO_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(removeOldCopies());
  self.clients.claim();
});

// Apps published to folders of one site share its caches, so only a copy that holds this app's own page is its to remove.
async function removeOldCopies() {
  for (const key of await caches.keys()) {
    if (key === EIAIO_VERSION) continue;
    const copy = await caches.open(key);
    if (await copy.match(self.registration.scope)) await caches.delete(key);
  }
}

self.addEventListener('fetch', event => {
  // Only the app's own files are kept; anything sent elsewhere (a household's records) goes straight to the network.
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then(found => found || fetch(event.request)));
});
// eiaio-1419516bdac0aaf5
