/**
 * Grossmart PWA Service Worker (v2.0.0)
 * Modern Commercial POS - Cache auto-invalidation
 */

const CACHE_NAME = 'grossmart-static-v2';
const DYNAMIC_CACHE = 'grossmart-dynamic-v2';

self.addEventListener('install', (event) => {
  // Langsung aktif tanpa menunggu tab ditutup
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      // Hapus seluruh cache lama agar frontend baru langsung muncul
      return Promise.all(keys.map((key) => caches.delete(key)));
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Jangan cache jika di localhost / development
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
    return;
  }

  if (req.method !== 'GET') {
    return;
  }

  // Network-first untuk seluruh file agar perubahan terbaru selalu langsung ter-render
  event.respondWith(
    fetch(req)
      .then((networkResponse) => {
        return networkResponse;
      })
      .catch(() => {
        return caches.match(req);
      })
  );
});
