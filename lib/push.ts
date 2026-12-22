import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { prisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";

/*
 * Sends notifications to people's browsers (Web Push). Each message is encrypted for one browser
 * and handed to that browser's own push service, which shows it even when Compete is closed.
 * The keys come from `pnpm dlx web-push generate-vapid-keys`; changing them turns off every
 * device that already has notifications on.
 */

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;

/** What browsers need to turn notifications on; null while the keys aren't set. */
export const pushPublicKey = publicKey && privateKey ? publicKey : null;

export type PushMessage = {
  title: string;
  body: string;
  /** The page a tap opens, e.g. "/today" */
  url: string;
  /** A newer notification with the same tag replaces the older one */
  tag: string;
  /** How long the push service keeps trying while the device is offline */
  hours: number;
};

/**
 * The push services browsers use. The server sends requests to these addresses and they come
 * from the browser, so anything else is refused.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Brave, Opera, Samsung Internet
  /^jmt17\.google\.com$/, // Chrome test versions
  /\.push\.services\.mozilla\.com$/, // Firefox
  /\.notify\.windows\.com$/, // Edge
  /\.push\.apple\.com$/, // Safari
];

export function isPushEndpoint(value: string): boolean {
  if (value.length > 1000 || !URL.canParse(value)) return false;
  const { protocol, hostname, port, username } = new URL(value);
  return protocol === "https:" && !port && !username && PUSH_HOSTS.some((host) => host.test(hostname));
}

/** Sends one notification to every device a user turned on. Returns how many accepted it. */
export async function sendPush(userId: string, { hours, ...message }: PushMessage): Promise<number> {
  if (!publicKey || !privateKey) return 0;
  const devices = await prisma.pushDevice.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });

  const gone: string[] = [];
  const results = await Promise.all(
    devices.map(async (device) => {
      try {
        await sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          JSON.stringify(message),
          {
            // Push services want a way to reach the sender; they don't accept a localhost address.
            vapidDetails: {
              subject: siteUrl.startsWith("https://") ? siteUrl : "mailto:reminders@example.com",
              publicKey,
              privateKey,
            },
            TTL: Math.round(hours * 3600),
            timeout: 10_000,
          },
        );
        return true;
      } catch (error) {
        const status = error instanceof WebPushError ? error.statusCode : null;
        // The browser turned notifications off or no longer exists.
        if (status === 404 || status === 410) gone.push(device.id);
        else console.error(`Couldn't send a notification (${status ?? "no answer"}).`, error);
        return false;
      }
    }),
  );
  if (gone.length) await prisma.pushDevice.deleteMany({ where: { id: { in: gone } } });
  return results.filter(Boolean).length;
}
