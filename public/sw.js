// shortcut: offline copy is versioned here, bump this key when its text or tokens change.
const cacheName = 'greywiese-offline-v1';
const offlinePages = ['/offline/ru', '/offline/uk'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(offlinePages)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(
        keys
          .filter((key) => key.startsWith('greywiese-offline-') && key !== cacheName)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    (url.pathname !== '/' && !/^\/(ru|uk)(?:\/|$)/u.test(url.pathname))
  )
    return;
  // Only the two public offline documents are cached; account pages and API responses never are.
  event.respondWith(
    fetch(request).catch(async () => {
      const locale = url.pathname.split('/')[1] === 'uk' ? 'uk' : 'ru';
      const fallback = await caches.match(`/offline/${locale}`);
      return fallback ?? Response.error();
    }),
  );
});
