// Service Worker KSM: WebAPK + Push Notifikasi + Antrean Kotak Masuk + Opsi 1
const NOTIF_QUEUE_CACHE = 'ksm-notif-inbox-queue';
const NOTIF_QUEUE_KEY = 'ksm-notif-queue.json';
const NOTIF_PREFS_KEY = 'ksm-notif-prefs.json';

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key === NOTIF_QUEUE_CACHE) return Promise.resolve();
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

function simpanKeAntreanInbox(item) {
  const queueUrl = new URL(NOTIF_QUEUE_KEY, self.registration.scope).href;
  return caches.open(NOTIF_QUEUE_CACHE).then(function (cache) {
    return cache.match(queueUrl).then(function (res) {
      return res ? res.json().catch(function () { return []; }) : [];
    }).then(function (list) {
      if (!Array.isArray(list)) list = [];
      list.unshift(item);
      if (list.length > 30) list = list.slice(0, 30);
      return cache.put(queueUrl, new Response(JSON.stringify(list), {
        headers: { 'Content-Type': 'application/json' }
      }));
    });
  }).catch(function () {});
}

function bacaPrefsNotif() {
  const prefsUrl = new URL(NOTIF_PREFS_KEY, self.registration.scope).href;
  return caches.open(NOTIF_QUEUE_CACHE).then(function (cache) {
    return cache.match(prefsUrl);
  }).then(function (res) {
    return res ? res.json() : { noOpenBrowser: false };
  }).catch(function () {
    return { noOpenBrowser: false };
  });
}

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

  const now = Date.now();
  const notifItem = {
    id: 'push_' + now + '_' + Math.floor(Math.random() * 1000),
    title: title,
    body: body,
    createdAt: now,
    read: false
  };

  const options = {
    body: body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    vibrate: [120, 60, 120],
    tag: 'ksm-pusat-' + now,
    renotify: true,
    data: { url: targetUrl }
  };

  const tasks = [
    simpanKeAntreanInbox(notifItem),
    self.registration.showNotification(title, options)
  ];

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

  const openUrlObj = new URL(rawUrl, scopePrefix);
  openUrlObj.searchParams.set('open_notif', '1');
  const fullTargetUrl = openUrlObj.href;

  event.waitUntil(
    bacaPrefsNotif().then(function (prefs) {
      // Jika Mode Layar Depan aktif di HP ini: cukup tutup notifikasi, jangan buka Chrome
      if (prefs && prefs.noOpenBrowser === true) {
        return;
      }

      return clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
        let targetClient = null;

        for (let i = 0; i < clientList.length; i++) {
          const c = clientList[i];
          if (c.url && c.url.indexOf(scopePrefix + 'homescreen.html') === 0) {
            targetClient = c;
            break;
          }
        }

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
          const isHome = targetClient.url && targetClient.url.indexOf(scopePrefix + 'homescreen.html') === 0;
          if (!isHome && 'navigate' in targetClient) {
            return targetClient.navigate(fullTargetUrl).then(function (navClient) {
              return (navClient || targetClient).focus();
            }).catch(function () {
              return targetClient.focus();
            });
          }

          return targetClient.focus().then(function (focusedClient) {
            const activeClient = focusedClient || targetClient;
            if (activeClient && activeClient.postMessage) {
              activeClient.postMessage({ type: 'KSM_NOTIF_CLICKED', openInbox: true });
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
      });
    })
  );
});
