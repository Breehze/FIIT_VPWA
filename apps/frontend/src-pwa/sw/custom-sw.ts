/*
 * This file (which will be your service worker)
 * is picked up by the build system ONLY if
 * quasar.config file > pwa > workboxMode is set to "InjectManifest"
 */

import { NavigationRoute, registerRoute } from "workbox-routing";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute
} from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & typeof globalThis;


interface PushPayload {
  title?: string;
  body?: string;
}


self.addEventListener('push', (event: PushEvent) => {
  let payload: PushPayload = {};

  if (event.data) {
    try {
      payload = event.data.json() as PushPayload;
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = typeof payload.title === 'string' ? payload.title : 'New message';

  const body = typeof payload.body === 'string' ? payload.body : 'You have a new message.';

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      if (windows.some((client) => client.visibilityState === 'visible')) return;

      await self.registration.showNotification(title, {
        body,
        icon: '/icons/icon-128x128.png',
        data: {
          url: '/chat',
        },
      });
    })(),
  );
});


self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const targetUrl = new URL('/chat', self.location.origin).href;

      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const existingWindow = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );

      if (existingWindow) {
        const navigatedWindow = await existingWindow.navigate(targetUrl);
        await (navigatedWindow ?? existingWindow).focus();
      } else {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});

// Use with precache injection
precacheAndRoute(self.__WB_MANIFEST);

cleanupOutdatedCaches();


if (import.meta.env.QUASAR_PROD) {
  registerRoute(
    new NavigationRoute(
      createHandlerBoundToURL(
        import.meta.env.QUASAR_PWA_FALLBACK_HTML
      ),
      {
        denylist: [
          new RegExp(
            import.meta.env.QUASAR_PWA_SERVICE_WORKER_REGEX
          ),

          /workbox-(.)*\.js$/,

          /^\/(?:user|channels|invites|login|logout|register|socket)(?:\/|$)/,
        ],
      }
    )
  );
}
