/* Palpanote service worker. Generated from server/sw-template.js; do not edit.
 *
 * It precaches the app's static files and branding, and nothing else. The
 * app never makes requests with client data, and this worker never caches
 * any response that is not on the precache list.
 */
const CACHE = 'palpanote-' + __CACHE_VERSION__;
const PRECACHE = __PRECACHE__;
const SCOPE = new URL(self.registration.scope);
const URLS = new Set(PRECACHE.map((p) => new URL(p, SCOPE).href));
const INDEX = new URL('index.html', SCOPE).href;
// Hashed build assets never change; everything else is revalidated online.
const IMMUTABLE = new URL('assets/', SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(new URL(p, SCOPE).href, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('palpanote-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const isNavigation = request.mode === 'navigate' && url.origin === SCOPE.origin && url.href.startsWith(SCOPE.href);
  const key = isNavigation ? INDEX : url.href;
  if (!URLS.has(key)) return;

  if (key.startsWith(IMMUTABLE)) {
    event.respondWith(caches.match(key).then((hit) => hit || fetch(request)));
    return;
  }
  // Network first so a changed brand shows at once; cache when offline.
  event.respondWith(
    fetch(isNavigation ? INDEX : request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(key, copy)));
        }
        return response;
      })
      .catch(() => caches.match(key).then((hit) => hit || Response.error())),
  );
});
