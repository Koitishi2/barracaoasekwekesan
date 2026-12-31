const CACHE_NAME = "ase-kwe-kesan-web-75-conta12";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=75-conta12", "./app.js?v=75-conta12", "./arte.jpg", "./auth-gate.css?v=75-conta12", "./auth-gate.js?v=75-conta12", "./browser-bridge.js?v=75-conta12", "./calendar.js?v=75-conta12", "./contributions-adapter.js?v=75-conta12", "./contributions-ui.js?v=75-conta12", "./contributions.css?v=75-conta12", "./emblema-hd.png", "./enhancements.js?v=75-conta12", "./header-art.svg", "./intro.js?v=75-conta12", "./knowledge.js?v=75-conta12", "./learning.css?v=75-conta12", "./learning.js?v=75-conta12", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=75-conta12", "./pwa.css?v=75-roxo3", "./pwa.js?v=75-install2", "./qrcode.js?v=75-conta12", "./recordings.js?v=75-conta12", "./recovery-ui.js?v=75-phone2", "./references.js?v=75-conta12", "./style.css?v=75-conta12", "./timeline.js?v=75-conta12", "./tridente.svg", "./update-notice.js?v=75-conta12", "./web-updates.js?v=75-conta12", "./web-version.js?v=75-conta12"];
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
