/* ==========================================================================
   Playhead Cycles Studio — Service Worker (PWA Offline & Instant Load Cache)
   Network-first for HTML/JS/CSS so updates arrive immediately;
   Cache-first for immutable multi-sampled studio instruments (/samples/*.js).
   ========================================================================== */

const CACHE_NAME = 'playhead-cycles-v1.4.3';
const CORE_ASSETS = [
  './',
  './index.html',
  './studio.html',
  './legal.html',
  './landing.css',
  './styles.css',
  './billing-config.js',
  './billing.js',
  './firebase-config.js',
  './cloud.js',
  './midi.js',
  './webmidi.js',
  './audio.js',
  './demo-scene.js',
  './analyzer.js',
  './artwork-mode.js',
  './chess-mode.js',
  './metro-mode.js',
  './composers.js',
  './app.js',
  './manifest.json',
  './icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for large immutable instrument sample banks
  if (url.pathname.includes('/samples/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline fallback for core UI/app files
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
