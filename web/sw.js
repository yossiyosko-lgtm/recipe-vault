// VERSION מוחלף בזמן הפריסה, כך שכל גרסה מקבלת מטמון חדש
const CACHE = 'vault-__VERSION__';
const FILES = ['./', 'index.html', 'app.css', 'js/app.js', 'js/core.js', 'js/art.js', 'fonts/suez-hebrew.woff2', 'fonts/suez-latin.woff2', 'fonts/rubik-hebrew.woff2', 'fonts/rubik-latin.woff2', 'data/recipes.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('vault-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\.apk$/.test(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request)));
});
