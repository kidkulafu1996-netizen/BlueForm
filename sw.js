// BlueForm service worker: keeps the app working offline.
// Bump VERSION whenever index.html changes so phones pick up the update.
const VERSION = 'blueform-v11';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', e => {
  // Cache each file on its own so one missing file can't block the install.
  e.waitUntil(caches.open(VERSION)
    .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('blueform-v') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Same-origin requests: answer from the cache straight away (works offline),
// then refresh the cache in the background when online.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      if (req.mode === 'navigate') {
        try {
          const page = await fetch(req, { cache: 'no-cache' });
          if (page.ok) {
            await cache.put('./index.html', page.clone());
            return page;
          }
          if (page.status < 500) return page;
        } catch (_) { /* The saved app shell is available offline. */ }
        return (await cache.match('./index.html')) || new Response('Offline', { status: 503 });
      }
      const hit = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      return hit || (await fresh) || new Response('Offline', { status: 503 });
    })
  );
});
