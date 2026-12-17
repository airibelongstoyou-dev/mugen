const CACHE_NAME = 'pw-pixel-v2';
const ASSETS = [
  './',
  './index.html',
  './game.js',
  './manifest.json',
  './sprites/goku.png',
  './sprites/enemy.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(ASSETS.map(url => cache.add(url)));
    })
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((res) => res || fetch(e.request))
  );
});
