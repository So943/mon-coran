/* Mon élan : coquille hors ligne. L'audio n'est jamais mis en cache. */
const CACHE = 'mon-elan-v1';
const COQUILLE = ['./', 'index.html', 'app.js?v=1', 'data.js?v=1', 'coran-data.js?v=1', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const police = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !police) return; // audio et reste : réseau direct
  e.respondWith(caches.open(CACHE).then(async c => {
    const enCache = await c.match(r);
    const reseau = fetch(r).then(rep => { if (rep && (rep.ok || rep.type === 'opaque')) c.put(r, rep.clone()); return rep; }).catch(() => enCache);
    if (police && enCache) return enCache;
    return enCache || reseau;
  }));
});
