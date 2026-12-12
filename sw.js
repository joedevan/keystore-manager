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

// =========================================================================
// PENERIMA PUSH NOTIFIKASI FIREBASE (SAAT APLIKASI DI-CLOSE)
// =========================================================================
self.addEventListener('push', function (event) {
  let title = 'Info Pusat KSM';
  let body = 'Ada pemberitahuan baru dari Admin Pusat.';
  let targetUrl = './homescreen.html';

  if (event.data) {
    try {
      const payload = event.data.json();
      const notif = payload.notification || payload.data || {};
      if (notif.title) title = notif.title;
      if (notif.body) body = notif.body;
      if (payload.fcmOptions && payload.fcmOptions.link) {
        targetUrl = payload.fcmOptions.link;
      } else if (notif.click_action) {
        targetUrl = notif.click_action;
      }
    } catch (e) {
      body = event.data.text() || body;
    }
  }

  const options = {
    body: body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    vibrate: [120, 60, 120],
    tag: 'ksm-pusat-notif',
    renotify: true,
    data: { url: targetUrl }
  };

  const tasks = [self.registration.showNotification(title, options)];
  if (self.navigator && 'setAppBadge' in self.navigator) {
    tasks.push(self.navigator.setAppBadge(1).catch(function () {}));
  }

  event.waitUntil(Promise.all(tasks));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url)
    ? event.notification.data.url
    : './homescreen.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.indexOf('/keystore-manager/') !== -1 && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
