// Shows push notifications and opens the page they point to. Nothing else: no
// caching, no offline pages and no network requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
);

// Only a page on this site can be opened.
const page = (value) => {
  const home = new URL('/', self.location.origin);
  if (typeof value !== 'string' || !value.startsWith('/')) return home.href;
  const url = new URL(value, home);
  return url.origin === home.origin ? url.href : home.href;
};

self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    // Something must still be shown, or the browser takes the permission away.
  }
  const words = (value, limit) =>
    typeof value === 'string' ? value.slice(0, limit) : '';
  const tag = words(data?.tag, 64);
  event.waitUntil(
    self.registration.showNotification(
      words(data?.title, 120) || self.location.hostname,
      {
        body: words(data?.body, 300),
        icon: '/android-chrome-192x192.png',
        data: { url: words(data?.url, 300) },
        ...(tag ? { tag, renotify: true } : {}),
      },
    ),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = page(event.notification.data?.url);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window' });
      for (const client of windows)
        try {
          return await ((await client.navigate(url)) ?? client).focus();
        } catch {
          // This window can't be moved; try the next, then open a new one.
        }
      return self.clients.openWindow(url);
    })(),
  );
});
