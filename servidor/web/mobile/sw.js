const CACHE_NAME = "ase-kwe-kesan-web-88-illustrated41";
const SHELL = ["./", "./index.html", "./app.webmanifest", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", "./abertura.mp4", "./alignment.js?v=88-illustrated41", "./app.js?v=88-illustrated41", "./art-caboclo.webp", "./art-candles.webp", "./art-drum.webp", "./art-elder.webp", "./art-emblem.webp", "./art-exu.webp", "./art-owl.webp", "./art-player-elder.webp", "./art-singer.webp", "./arte.jpg", "./auth-gate.css?v=88-illustrated41", "./auth-gate.js?v=88-illustrated41", "./browser-bridge.js?v=88-illustrated41", "./calendar.js?v=88-illustrated41", "./contributions-adapter.js?v=88-illustrated41", "./contributions-ui.js?v=88-illustrated41", "./contributions.css?v=88-illustrated41", "./emblema-hd.png", "./enhancements.js?v=88-illustrated41", "./header-art.svg", "./illustrated.css?v=88-illustrated41", "./intro.js?v=88-illustrated41", "./knowledge.js?v=88-illustrated41", "./learning.css?v=88-illustrated41", "./learning.js?v=88-illustrated41", "./logo.png", "./painel-verde.webp", "./portable-backup.js?v=88-illustrated41", "./practice-tools.js?v=88-illustrated41", "./preceitos.js?v=88-illustrated41", "./pwa.css?v=88-roxo3", "./pwa.js?v=88-install2", "./qrcode.js?v=88-illustrated41", "./recordings.js?v=88-illustrated41", "./recovery-ui.js?v=88-phone2", "./references.js?v=88-illustrated41", "./style.css?v=88-illustrated41", "./timeline.js?v=88-illustrated41", "./tridente.svg", "./update-notice.js?v=88-illustrated41", "./web-updates.js?v=88-illustrated41", "./web-version.js?v=88-illustrated41"];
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
