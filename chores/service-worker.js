// Keeps every file of the published app, so it opens without a network once it has been opened once. The list and
// its version are written by publish into service-worker-files.js; a new version replaces the old copy.
importScripts('service-worker-files.js');

self.addEventListener('install', event => {
  event.waitUntil(caches.open(EIAIO_VERSION).then(cache => cache.addAll(EIAIO_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key !== EIAIO_VERSION).map(key => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  // Only the app's own files are kept; anything sent elsewhere (a household's records) goes straight to the network.
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then(found => found || fetch(event.request)));
});
// eiaio-b8027d9be5e7c7ff
