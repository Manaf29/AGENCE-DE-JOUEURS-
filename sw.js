// Service worker : le jeu fonctionne hors ligne, mais charge toujours la dernière version quand il y a du réseau.
const CACHE = 'mandat-v17';
const FILES = ['./', './index.html', './css/style.css', './js/main.js', './js/version.js', './js/ui.js', './js/engine.js', './js/world.js', './js/data.js', './js/util.js', './js/realdata.js', './js/realdata2.js', './js/individual.js', './js/business.js', './js/org.js', './js/analyst.js', './js/season.js', './js/photos.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  // Code et pages : toujours depuis le serveur (sans cache HTTP), le cache ne sert que hors ligne
  const code = req.mode === 'navigate' || /\.(js|css|html|webmanifest)(\?|$)/.test(req.url) || req.url.endsWith('/');
  const net = code ? fetch(req, { cache: 'no-store' }) : fetch(req);
  e.respondWith(net.then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then((m) => m || caches.match('./index.html'))));
});
