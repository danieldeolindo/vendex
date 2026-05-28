// VendEx Service Worker
const CACHE = 'vendex-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // Firebase / Google APIs: sempre rede, sem cache
  if (e.request.url.includes('firebase') || e.request.url.includes('googleapis')) return;

  // Assets do app: cache-first (garante funcionamento offline e critério PWA)
  const url = new URL(e.request.url);
  if (ASSETS.includes(url.pathname) || url.pathname.startsWith('/icons/')) {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request))
    );
    return;
  }

  // Demais requests: network-first com fallback para cache
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
