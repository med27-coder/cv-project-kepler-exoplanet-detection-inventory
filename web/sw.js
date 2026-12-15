// The installed app's service worker (web/src/49o-app.js registers it): the map keeps working offline.
// Network first, always: a fresh page and fresh data whenever there is a connection, so a release is never held back
// by an old copy. Every file of this site that loads is kept as the fallback for when there is none. Nothing from
// other sites is touched (the CDS sky images and every link pass straight through).
const CACHE = 'kepler-star-map-v1';
const SHELL = ['./', 'index.html', 'style.css', 'starmap.js', 'loading.js', 'manifest.webmanifest',
  'data/systems.js', 'data/ccd.js', 'data/earth.js', 'data/gallery.js', 'data/resolutions.js',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Kept under its address without the query: each release stamps a new ?v= on the page's files, and keyed with it
  // every release would leave another full copy behind; this way the new copy replaces the old one.
  const key = new URL(req.url);
  key.search = '';
  event.respondWith(fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(cache => cache.put(key.href, copy));
    }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })
    .then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
