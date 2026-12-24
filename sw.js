const CACHE = 'pesca-v13';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/db.js', 'js/nube.js', 'manifest.webmanifest',
  'icons/icon-v4.svg', 'icons/icon-v4-192.png', 'icons/icon-v4-512.png', 'icons/ios-v4.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Otras apps de la iglesia comparten esta dirección: aquí se borran solo las copias viejas de Pesca.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pesca-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Siempre la versión guardada completa; la nueva llega entera al cambiar CACHE, nunca mezclada archivo por archivo.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('index.html')) || fetch(r)));
});
