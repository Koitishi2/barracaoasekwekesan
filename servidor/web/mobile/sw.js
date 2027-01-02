const CACHE_NAME = "ase-kwe-kesan-web-111-illustrated42";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=111-illustrated42", "./app.js?v=111-illustrated42", "./art-caboclo.webp", "./art-candles.webp", "./art-drum.webp", "./art-elder.webp", "./art-emblem.webp", "./art-exu.webp", "./art-owl.webp", "./art-player-caboclo.webp", "./art-player-elder.webp", "./art-player-exu.webp", "./art-player-pombagira.webp", "./art-singer.webp", "./arte.jpg", "./auth-gate.css?v=111-illustrated42", "./auth-gate.js?v=111-illustrated42", "./browser-bridge.js?v=111-illustrated42", "./calendar.js?v=111-illustrated42", "./contributions-adapter.js?v=111-illustrated42", "./contributions-ui.js?v=111-illustrated42", "./contributions.css?v=111-illustrated42", "./emblema-hd.png", "./enhancements.js?v=111-illustrated42", "./header-art.svg", "./house-layout.css?v=111-illustrated42", "./illustrated.css?v=111-illustrated42", "./intro.js?v=111-illustrated42", "./knowledge.js?v=111-illustrated42", "./learning.css?v=111-illustrated42", "./learning.js?v=111-illustrated42", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=111-illustrated42", "./practice-tools.js?v=111-illustrated42", "./preceitos-book.svg", "./preceitos.js?v=111-illustrated42", "./pwa.css?v=111-roxo3", "./pwa.js?v=111-install2", "./qrcode.js?v=111-illustrated42", "./recordings.js?v=111-illustrated42", "./recovery-ui.js?v=111-phone2", "./references.js?v=111-illustrated42", "./style.css?v=111-illustrated42", "./timeline.js?v=111-illustrated42", "./tridente.svg", "./update-notice.js?v=111-illustrated42", "./web-updates.js?v=111-illustrated42", "./web-version.js?v=111-illustrated42"];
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
