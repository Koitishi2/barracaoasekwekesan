const CACHE_NAME = 'ase-kwe-kesan-web-v7';
const SHELL = [
  './', './index.html', './style.css', './browser-bridge.js', './pwa.js',
  './intro.js', './references.js', './knowledge.js', './timeline.js', './alignment.js',
  './qrcode.js', './contributions.css?panel=44', './contributions-ui.js?panel=44', './contributions-adapter.js', './calendar.js', './update-notice.js', './app.js', './toques-ui.js', './recordings.js', './enhancements.js',
  './abertura.mp4', './painel-verde.webp', './logo.png', './arte.jpg', './header-art.svg', './tridente.svg'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ase-kwe-kesan-web-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/updates/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)); return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
    return response;
  })));
});
