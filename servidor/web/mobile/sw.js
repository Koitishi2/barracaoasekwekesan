const CACHE_NAME = "ase-kwe-kesan-web-72-gestao9";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=72-gestao9", "./app.js?v=72-gestao9", "./arte.jpg", "./auth-gate.css?v=72-gestao9", "./auth-gate.js?v=72-gestao9", "./browser-bridge.js?v=72-gestao9", "./calendar.js?v=72-gestao9", "./contributions-adapter.js?v=72-gestao9", "./contributions-ui.js?v=72-gestao9", "./contributions.css?v=72-gestao9", "./emblema-hd.png", "./enhancements.js?v=72-gestao9", "./header-art.svg", "./intro.js?v=72-gestao9", "./knowledge.js?v=72-gestao9", "./learning.css?v=72-gestao9", "./learning.js?v=72-gestao9", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=72-gestao9", "./pwa.css?v=72-install2", "./pwa.js?v=72-install2", "./qrcode.js?v=72-gestao9", "./recordings.js?v=72-gestao9", "./recovery-ui.js?v=72-phone2", "./references.js?v=72-gestao9", "./style.css?v=72-gestao9", "./timeline.js?v=72-gestao9", "./tridente.svg", "./update-notice.js?v=72-gestao9", "./web-updates.js?v=72-gestao9", "./web-version.js?v=72-gestao9"];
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
