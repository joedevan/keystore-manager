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
  tag: 'ksm-pusat-' + Date.now(),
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

  const scopePrefix = self.registration.scope;
  const rawUrl = (event.notification.data && event.notification.data.url)
    ? event.notification.data.url
    : './homescreen.html';
  const fullTargetUrl = new URL(rawUrl, scopePrefix).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      let targetClient = null;

      // 1. Prioritaskan tab/jendela yang sudah membuka homescreen.html
      for (let i = 0; i < clientList.length; i++) {
        const c = clientList[i];
        if (c.url && c.url.indexOf(scopePrefix + 'homescreen.html') === 0) {
          targetClient = c;
          break;
        }
      }

      // 2. Jika tidak ada, pakai tab/jendela lain yang masih berada di aplikasi KSM
      if (!targetClient) {
        for (let i = 0; i < clientList.length; i++) {
          const c = clientList[i];
          if (c.url && c.url.indexOf(scopePrefix) === 0) {
            targetClient = c;
            break;
          }
        }
      }

      if (targetClient && 'focus' in targetClient) {
        return targetClient.focus().then(function (focusedClient) {
          const activeClient = focusedClient || targetClient;
          if (activeClient && activeClient.postMessage) {
            activeClient.postMessage({ type: 'KSM_NOTIF_CLICKED' });
          }
          return activeClient;
        }).catch(function () {
          if (clients.openWindow) {
            return clients.openWindow(fullTargetUrl);
          }
        });
      }

      if (clients.openWindow) {
        return clients.openWindow(fullTargetUrl);
      }
    })
  );
});
