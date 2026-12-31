const CACHE_NAME = "ase-kwe-kesan-web-76-pix14";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=76-pix14", "./app.js?v=76-pix14", "./arte.jpg", "./auth-gate.css?v=76-pix14", "./auth-gate.js?v=76-pix14", "./browser-bridge.js?v=76-pix14", "./calendar.js?v=76-pix14", "./contributions-adapter.js?v=76-pix14", "./contributions-ui.js?v=76-pix14", "./contributions.css?v=76-pix14", "./emblema-hd.png", "./enhancements.js?v=76-pix14", "./header-art.svg", "./intro.js?v=76-pix14", "./knowledge.js?v=76-pix14", "./learning.css?v=76-pix14", "./learning.js?v=76-pix14", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=76-pix14", "./pwa.css?v=76-roxo3", "./pwa.js?v=76-install2", "./qrcode.js?v=76-pix14", "./recordings.js?v=76-pix14", "./recovery-ui.js?v=76-phone2", "./references.js?v=76-pix14", "./style.css?v=76-pix14", "./timeline.js?v=76-pix14", "./tridente.svg", "./update-notice.js?v=76-pix14", "./web-updates.js?v=76-pix14", "./web-version.js?v=76-pix14"];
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
