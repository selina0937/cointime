const CACHE_NAME = 'cointime-v21';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/config.js',
  './js/holidays.js',
  './js/gamify.js',
  './js/vault.js',
  './js/cards.js',
  './js/data.js',
  './js/storage.js',
  './js/timer.js',
  './js/app.js',
  './assets/cards/s1_01_n.webp',
  './assets/cards/s1_01_r.webp',
  './assets/cards/s1_01_sr.webp',
  './assets/cards/s1_01_ssr.webp',
  './assets/cards/s1_02_n.webp',
  './assets/cards/s1_02_r.webp',
  './assets/cards/s1_02_sr.webp',
  './assets/cards/s1_02_ssr.webp',
  './assets/cards/s1_03_n.webp',
  './assets/cards/s1_03_r.webp',
  './assets/cards/s1_03_sr.webp',
  './assets/cards/s1_03_ssr.webp',
  './assets/cards/s1_04_n.webp',
  './assets/cards/s1_04_r.webp',
  './assets/cards/s1_04_sr.webp',
  './assets/cards/s1_04_ssr.webp',
  './assets/cards/s1_05_n.webp',
  './assets/cards/s1_05_r.webp',
  './assets/cards/s1_05_sr.webp',
  './assets/cards/s1_05_ssr.webp',
  './assets/cards/s1_06_n.webp',
  './assets/cards/s1_06_r.webp',
  './assets/cards/s1_06_sr.webp',
  './assets/cards/s1_06_ssr.webp',
  './assets/cards/study_01.webp',
  './assets/cards/study_02.webp',
  './assets/cards/study_03.webp',
  './assets/cards/study_04.webp',
  './assets/cards/study_05.webp',
  './assets/cards/study_06.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          ASSETS.map((u) =>
            fetch(new Request(u, { cache: 'no-cache' }))
              .then((res) => (res.ok ? cache.put(u, res) : null))
              .catch(() => {})
          )
        )
      )
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
