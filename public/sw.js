// Keeps a copy of the app on the phone, so it opens in a bar with no signal.
// If the phone drops the tab while you are in another app, the browser reloads
// the page when you return, and this makes that work offline too.

// The Dockerfile replaces 'dev' with the image's version. A new version means a
// new cache, so phones get all files of an update together, on the next visit.
const VERSION = 'dev';
const CACHE = `simple-darts-${VERSION}`;

// Every file in this directory except sw.js. A test checks that none is missing.
const FILES = [
  './',
  'app.js',
  'checkout.js',
  'dart.js',
  'engine.js',
  'icon-192.png',
  'icon-512.png',
  'manifest.json',
  'modes.js',
  'style.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (VERSION === 'dev') return; // always fresh files while developing
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)),
  );
});
