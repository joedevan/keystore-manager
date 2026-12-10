// Service Worker minimalis khusus pemicu Install WebAPK (Android 10+ & Chrome 120+)
// Tanpa cache file HTML/CSS/JS agar tidak memicu masalah cache membandel
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function () {
  // Pass-through langsung ke jaringan
});
