const CACHE_NAME = "ase-kwe-kesan-web-74-roxo11";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=74-roxo11", "./app.js?v=74-roxo11", "./arte.jpg", "./auth-gate.css?v=74-roxo11", "./auth-gate.js?v=74-roxo11", "./browser-bridge.js?v=74-roxo11", "./calendar.js?v=74-roxo11", "./contributions-adapter.js?v=74-roxo11", "./contributions-ui.js?v=74-roxo11", "./contributions.css?v=74-roxo11", "./emblema-hd.png", "./enhancements.js?v=74-roxo11", "./header-art.svg", "./intro.js?v=74-roxo11", "./knowledge.js?v=74-roxo11", "./learning.css?v=74-roxo11", "./learning.js?v=74-roxo11", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=74-roxo11", "./pwa.css?v=74-roxo3", "./pwa.js?v=74-install2", "./qrcode.js?v=74-roxo11", "./recordings.js?v=74-roxo11", "./recovery-ui.js?v=74-phone2", "./references.js?v=74-roxo11", "./style.css?v=74-roxo11", "./timeline.js?v=74-roxo11", "./tridente.svg", "./update-notice.js?v=74-roxo11", "./web-updates.js?v=74-roxo11", "./web-version.js?v=74-roxo11"];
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
