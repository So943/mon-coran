/* La coquille change à chaque version ; les ressources lourdes restent en cache. */
const COQUILLE = 'mon-coran-20261227-2103-e3acf2';
const LOURD = 'mon-coran-lourd';
const POLICES = 'mon-coran-polices';
const FICHIERS = ['./', 'index.html', 'app.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/icon.svg', 'oreille.js',
  'vendor/transformers.min.js', 'data/quran.json', 'data/sourates.json',
  'data/cues.json', 'data/voix.json', 'data/islam.json', 'data/tajwid.json', 'data/versets.json'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(COQUILLE).then(async cache => { await cache.addAll(FICHIERS.filter(f => f !== 'data/voix.json')); try { await cache.add('data/voix.json'); } catch (_) {} }));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('mon-coran-') && ![COQUILLE, LOURD, POLICES].includes(key))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range')) return;
  const url = new URL(request.url);
  const base = new URL(self.registration.scope);
  let nom = null;
  if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) {
    const chemin = url.pathname.slice(base.pathname.length);
    if (chemin.startsWith('elan/')) return; // Mon élan a son propre service worker
    nom = /^(data\/audio|model|ort)\//.test(chemin) ? LOURD : COQUILLE;
  } else if (['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) {
    nom = POLICES;
  } else if (url.hostname === 'everyayah.com') {
    nom = LOURD; // versets en ligne (sourates non embarquées) : chaque verset entendu reste en cache
  }
  if (!nom) return;
  event.respondWith(caches.open(nom).then(async cache => {
    const present = await cache.match(request);
    if (present) return present;
    const response = await fetch(request);
    if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
    return response;
  }));
});
