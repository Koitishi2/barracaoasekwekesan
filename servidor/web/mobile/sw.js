const CACHE_NAME = "ase-kwe-kesan-web-66-phone2-listen3";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=66-amanhecer5", "./app.js?v=66-amanhecer5", "./arte.jpg", "./auth-gate.css?v=66-amanhecer5", "./auth-gate.js?v=66-amanhecer5", "./browser-bridge.js?v=66-amanhecer5", "./calendar.js?v=66-amanhecer5", "./contributions-adapter.js?v=66-amanhecer5", "./contributions-ui.js?v=66-amanhecer5", "./contributions.css?v=66-amanhecer5", "./emblema-hd.png", "./enhancements.js?v=66-amanhecer5", "./header-art.svg", "./intro.js?v=66-amanhecer5", "./knowledge.js?v=66-amanhecer5", "./learning.css?v=66-amanhecer5", "./learning.js?v=66-amanhecer5", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=66-amanhecer5", "./pwa.css?v=66-install2", "./pwa.js?v=66-install2", "./qrcode.js?v=66-amanhecer5", "./recordings.js?v=66-amanhecer5", "./recovery-ui.js?v=66-phone2", "./references.js?v=66-amanhecer5", "./style.css?v=66-amanhecer5", "./timeline.js?v=66-amanhecer5", "./tridente.svg", "./update-notice.js?v=66-amanhecer5", "./web-updates.js?v=66-amanhecer5", "./web-version.js?v=66-amanhecer5"];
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
