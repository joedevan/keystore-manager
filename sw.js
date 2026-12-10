// Service Worker minimalis khusus pemicu Install WebAPK (Android 10+ & Chrome 120+)
// Tanpa cache file HTML/CSS/JS + sapu bersih sisa cache versi lama
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return caches.delete(key);
        }));
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function () {
  // Pass-through langsung ke jaringan
});
