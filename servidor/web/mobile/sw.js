const CACHE_NAME = "ase-kwe-kesan-web-73-roxo10";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=73-roxo10", "./app.js?v=73-roxo10", "./arte.jpg", "./auth-gate.css?v=73-roxo10", "./auth-gate.js?v=73-roxo10", "./browser-bridge.js?v=73-roxo10", "./calendar.js?v=73-roxo10", "./contributions-adapter.js?v=73-roxo10", "./contributions-ui.js?v=73-roxo10", "./contributions.css?v=73-roxo10", "./emblema-hd.png", "./enhancements.js?v=73-roxo10", "./header-art.svg", "./intro.js?v=73-roxo10", "./knowledge.js?v=73-roxo10", "./learning.css?v=73-roxo10", "./learning.js?v=73-roxo10", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=73-roxo10", "./pwa.css?v=73-install2", "./pwa.js?v=73-install2", "./qrcode.js?v=73-roxo10", "./recordings.js?v=73-roxo10", "./recovery-ui.js?v=73-phone2", "./references.js?v=73-roxo10", "./style.css?v=73-roxo10", "./timeline.js?v=73-roxo10", "./tridente.svg", "./update-notice.js?v=73-roxo10", "./web-updates.js?v=73-roxo10", "./web-version.js?v=73-roxo10"];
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
