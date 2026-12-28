const CACHE_NAME = "ase-kwe-kesan-web-63-amanhecer1";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=63-amanhecer1", "./app.js?v=63-amanhecer1", "./arte.jpg", "./auth-gate.css?v=63-amanhecer1", "./auth-gate.js?v=63-amanhecer1", "./browser-bridge.js?v=63-amanhecer1", "./calendar.js?v=63-amanhecer1", "./contributions-adapter.js?v=63-amanhecer1", "./contributions-ui.js?v=63-amanhecer1", "./contributions.css?v=63-amanhecer1", "./emblema-hd.png", "./enhancements.js?v=63-amanhecer1", "./header-art.svg", "./intro.js?v=63-amanhecer1", "./knowledge.js?v=63-amanhecer1", "./learning.css?v=63-amanhecer1", "./learning.js?v=63-amanhecer1", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=63-amanhecer1", "./pwa.css?v=63-amanhecer1", "./pwa.js?v=63-amanhecer1", "./qrcode.js?v=63-amanhecer1", "./recordings.js?v=63-amanhecer1", "./recovery-ui.js?v=63-amanhecer1", "./references.js?v=63-amanhecer1", "./style.css?v=63-amanhecer1", "./timeline.js?v=63-amanhecer1", "./tridente.svg", "./update-notice.js?v=63-amanhecer1", "./web-updates.js?v=63-amanhecer1", "./web-version.js?v=63-amanhecer1"];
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
