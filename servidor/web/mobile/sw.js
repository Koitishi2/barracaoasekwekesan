const CACHE_NAME = "ase-kwe-kesan-web-70-mensalidade7";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=70-mensalidade7", "./app.js?v=70-mensalidade7", "./arte.jpg", "./auth-gate.css?v=70-mensalidade7", "./auth-gate.js?v=70-mensalidade7", "./browser-bridge.js?v=70-mensalidade7", "./calendar.js?v=70-mensalidade7", "./contributions-adapter.js?v=70-mensalidade7", "./contributions-ui.js?v=70-mensalidade7", "./contributions.css?v=70-mensalidade7", "./emblema-hd.png", "./enhancements.js?v=70-mensalidade7", "./header-art.svg", "./intro.js?v=70-mensalidade7", "./knowledge.js?v=70-mensalidade7", "./learning.css?v=70-mensalidade7", "./learning.js?v=70-mensalidade7", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=70-mensalidade7", "./pwa.css?v=70-install2", "./pwa.js?v=70-install2", "./qrcode.js?v=70-mensalidade7", "./recordings.js?v=70-mensalidade7", "./recovery-ui.js?v=70-phone2", "./references.js?v=70-mensalidade7", "./style.css?v=70-mensalidade7", "./timeline.js?v=70-mensalidade7", "./tridente.svg", "./update-notice.js?v=70-mensalidade7", "./web-updates.js?v=70-mensalidade7", "./web-version.js?v=70-mensalidade7"];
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
