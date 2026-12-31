const CACHE_NAME = "ase-kwe-kesan-web-71-chamas8";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=71-chamas8", "./app.js?v=71-chamas8", "./arte.jpg", "./auth-gate.css?v=71-chamas8", "./auth-gate.js?v=71-chamas8", "./browser-bridge.js?v=71-chamas8", "./calendar.js?v=71-chamas8", "./contributions-adapter.js?v=71-chamas8", "./contributions-ui.js?v=71-chamas8", "./contributions.css?v=71-chamas8", "./emblema-hd.png", "./enhancements.js?v=71-chamas8", "./header-art.svg", "./intro.js?v=71-chamas8", "./knowledge.js?v=71-chamas8", "./learning.css?v=71-chamas8", "./learning.js?v=71-chamas8", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=71-chamas8", "./pwa.css?v=71-install2", "./pwa.js?v=71-install2", "./qrcode.js?v=71-chamas8", "./recordings.js?v=71-chamas8", "./recovery-ui.js?v=71-phone2", "./references.js?v=71-chamas8", "./style.css?v=71-chamas8", "./timeline.js?v=71-chamas8", "./tridente.svg", "./update-notice.js?v=71-chamas8", "./web-updates.js?v=71-chamas8", "./web-version.js?v=71-chamas8"];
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
