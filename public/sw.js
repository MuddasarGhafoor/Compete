// Shows Compete's notifications, even when no Compete tab is open. Sent by lib/push.ts.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Not one of ours. Browsers still expect a notification for every push.
  }
  event.waitUntil(
    self.registration.showNotification(message.title ?? "Compete", {
      body: message.body ?? "Open Compete to see what's new.",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: message.tag,
      data: { url: message.url ?? "/today" },
    }),
  );
});

// A tap opens the right page, in the Compete tab that is already open if there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/today", self.location.origin);
  if (url.origin !== self.location.origin) return;

  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url.href);
      try {
        await open.focus();
        await open.navigate(url.href);
      } catch {
        await self.clients.openWindow(url.href);
      }
    })(),
  );
});
