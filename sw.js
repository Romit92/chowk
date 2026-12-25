/* Chowk service worker — app shell cache, network-first for the shell */
const CACHE = 'chowk-shell-v10';
const SHELL = ['./', './index.html', './version.json', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './fonts/gambetta-400.woff2', './fonts/gambetta-500.woff2', './fonts/gambetta-600.woff2', './fonts/gambetta-700.woff2', './seat3d.js', './vendor/three.module.min.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // fonts and other origins go straight to the network
  if (url.searchParams.has('t')) return;               // update checks always go to the network, never cached
  if (req.mode === 'navigate') {
    // network first so a new build lands, cache as the offline fallback
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => hit))
  );
});
