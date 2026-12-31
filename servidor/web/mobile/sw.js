const CACHE_NAME = "ase-kwe-kesan-web-87-abertura16";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=87-abertura16", "./app.js?v=87-abertura16", "./arte.jpg", "./auth-gate.css?v=87-abertura16", "./auth-gate.js?v=87-abertura16", "./browser-bridge.js?v=87-abertura16", "./calendar.js?v=87-abertura16", "./contributions-adapter.js?v=87-abertura16", "./contributions-ui.js?v=87-abertura16", "./contributions.css?v=87-abertura16", "./emblema-hd.png", "./enhancements.js?v=87-abertura16", "./header-art.svg", "./intro.js?v=87-abertura16", "./knowledge.js?v=87-abertura16", "./learning.css?v=87-abertura16", "./learning.js?v=87-abertura16", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=87-abertura16", "./practice-tools.js?v=87-abertura16", "./preceitos.js?v=87-abertura16", "./pwa.css?v=87-roxo3", "./pwa.js?v=87-install2", "./qrcode.js?v=87-abertura16", "./recordings.js?v=87-abertura16", "./recovery-ui.js?v=87-phone2", "./references.js?v=87-abertura16", "./style.css?v=87-abertura16", "./timeline.js?v=87-abertura16", "./tridente.svg", "./update-notice.js?v=87-abertura16", "./web-updates.js?v=87-abertura16", "./web-version.js?v=87-abertura16"];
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
