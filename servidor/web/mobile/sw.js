const CACHE_NAME = "ase-kwe-kesan-web-77-bancos15";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=77-bancos15", "./app.js?v=77-bancos15", "./arte.jpg", "./auth-gate.css?v=77-bancos15", "./auth-gate.js?v=77-bancos15", "./browser-bridge.js?v=77-bancos15", "./calendar.js?v=77-bancos15", "./contributions-adapter.js?v=77-bancos15", "./contributions-ui.js?v=77-bancos15", "./contributions.css?v=77-bancos15", "./emblema-hd.png", "./enhancements.js?v=77-bancos15", "./header-art.svg", "./intro.js?v=77-bancos15", "./knowledge.js?v=77-bancos15", "./learning.css?v=77-bancos15", "./learning.js?v=77-bancos15", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=77-bancos15", "./pwa.css?v=77-roxo3", "./pwa.js?v=77-install2", "./qrcode.js?v=77-bancos15", "./recordings.js?v=77-bancos15", "./recovery-ui.js?v=77-phone2", "./references.js?v=77-bancos15", "./style.css?v=77-bancos15", "./timeline.js?v=77-bancos15", "./tridente.svg", "./update-notice.js?v=77-bancos15", "./web-updates.js?v=77-bancos15", "./web-version.js?v=77-bancos15"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ase-kwe-kesan-web-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/updates/') || url.pathname.endsWith('/release.json')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
