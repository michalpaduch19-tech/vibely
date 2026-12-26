/* Vibely Push Notification Service Worker (W3C Web Push / VAPID + FCM compatible) */

const VIBELY_DEFAULT_ICON = '/pwa-192x192.png';
const VIBELY_DEFAULT_BADGE = '/pwa-192x192.png';

function resolveSafePath(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '/activity?tab=notifications';
  }
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, self.location.origin);
    if (parsed.origin === self.location.origin) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Fallback below
  }
  return '/activity?tab=notifications';
}

function resolveNotificationTag(data) {
  if (typeof data.tag === 'string' && data.tag.trim()) {
    return data.tag.trim().slice(0, 100);
  }
  if (typeof data.conversationId === 'string' && data.conversationId.trim()) {
    return `vibely-dm-${data.conversationId.trim().slice(0, 80)}`;
  }
  if (typeof data.category === 'string' && data.category.trim()) {
    return `vibely-${data.category.trim()}${data.entityId ? `-${String(data.entityId).slice(0, 60)}` : ''}`;
  }
  return 'vibely-notification';
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Vibely', body: event.data.text() };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const fcmOptions = payload.fcmOptions || {};

  const title =
    (typeof payload.title === 'string' && payload.title) ||
    (typeof notification.title === 'string' && notification.title) ||
    (typeof data.title === 'string' && data.title) ||
    'Vibely';

  const body =
    (typeof payload.body === 'string' && payload.body) ||
    (typeof notification.body === 'string' && notification.body) ||
    (typeof data.body === 'string' && data.body) ||
    '';

  const icon =
    (typeof payload.icon === 'string' && payload.icon) ||
    (typeof notification.icon === 'string' && notification.icon) ||
    VIBELY_DEFAULT_ICON;

  const badge =
    (typeof payload.badge === 'string' && payload.badge) || VIBELY_DEFAULT_BADGE;

  const image =
    (typeof payload.image === 'string' && payload.image) ||
    (typeof notification.image === 'string' && notification.image) ||
    undefined;

  const targetUrl = resolveSafePath(data.url || fcmOptions.link);
  const tag = resolveNotificationTag(data);
  const timestamp =
    typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
      ? payload.timestamp
      : Date.now();

  const options = {
    body,
    icon,
    badge,
    ...(image ? { image } : {}),
    tag,
    renotify: true,
    requireInteraction: false,
    silent: false,
    dir: 'auto',
    timestamp,
    vibrate: [180, 70, 180],
    actions: [
      { action: 'open', title: 'Otwórz' },
      { action: 'dismiss', title: 'Zamknij' },
    ],
    data: {
      url: targetUrl,
      category: data.category || data.type || 'system',
      notificationId: data.notificationId || '',
      actorId: data.actorId || '',
      conversationId: data.conversationId || '',
      entityId: data.entityId || '',
    },
  };

  event.waitUntil(
    (async () => {
      // Broadcast to open Vibely tabs so unread counters & UI sync immediately
      const clientsList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      let hasFocusedMatchingChat = false;
      for (const client of clientsList) {
        try {
          client.postMessage({
            type: 'VIBELY_PUSH_RECEIVED',
            payload: {
              title,
              body,
              icon,
              data: options.data,
              timestamp,
            },
          });
          if (
            client.focused &&
            data.conversationId &&
            client.url.includes(`chatWith=`)
          ) {
            hasFocusedMatchingChat = true;
          }
        } catch {
          // Ignore individual client message errors
        }
      }

      if (hasFocusedMatchingChat) {
        return;
      }

      await self.registration.showNotification(title, options);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const targetUrl = resolveSafePath(event.notification?.data?.url);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'VIBELY_NOTIFICATION_NAVIGATE',
            url: targetUrl,
          });
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

// Keep push continuity after browser/OS restart or endpoint rotation
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        try {
          client.postMessage({ type: 'VIBELY_PUSH_SUBSCRIPTION_CHANGED' });
        } catch {
          // Ignore
        }
      }
    })
  );
});
