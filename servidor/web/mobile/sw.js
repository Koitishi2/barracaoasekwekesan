const CACHE_NAME = "ase-kwe-kesan-web-67-amanhecer6";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=67-amanhecer6", "./app.js?v=67-amanhecer6", "./arte.jpg", "./auth-gate.css?v=67-amanhecer6", "./auth-gate.js?v=67-amanhecer6", "./browser-bridge.js?v=67-amanhecer6", "./calendar.js?v=67-amanhecer6", "./contributions-adapter.js?v=67-amanhecer6", "./contributions-ui.js?v=67-amanhecer6", "./contributions.css?v=67-amanhecer6", "./emblema-hd.png", "./enhancements.js?v=67-amanhecer6", "./header-art.svg", "./intro.js?v=67-amanhecer6", "./knowledge.js?v=67-amanhecer6", "./learning.css?v=67-amanhecer6", "./learning.js?v=67-amanhecer6", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=67-amanhecer6", "./pwa.css?v=67-install2", "./pwa.js?v=67-install2", "./qrcode.js?v=67-amanhecer6", "./recordings.js?v=67-amanhecer6", "./recovery-ui.js?v=67-phone2", "./references.js?v=67-amanhecer6", "./style.css?v=67-amanhecer6", "./timeline.js?v=67-amanhecer6", "./tridente.svg", "./update-notice.js?v=67-amanhecer6", "./web-updates.js?v=67-amanhecer6", "./web-version.js?v=67-amanhecer6"];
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
