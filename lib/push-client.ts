/** Turning notifications on and off in this browser (client only). The server side is lib/push.ts. */
import type { DeviceInput } from "@/app/actions/reminders";

/**
 * Remembers who turned reminders on in this browser, so the next person to sign in here isn't
 * signed up for them too. `saved` is what the server last knew (see ReminderSync).
 */
const STORAGE_KEY = "compete-reminders";
type Choice = { userId: string; saved: string };

export function readChoice(): Choice | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function writeChoice(choice: Choice | null) {
  try {
    if (choice) localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is blocked; reminders still work until this browser's session ends.
  }
}

export type PushSupport = "yes" | "home-screen" | "no";

/** iPhones and iPads only allow notifications for sites on the Home Screen. */
export function pushSupport(): PushSupport {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "yes";
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isApple ? "home-screen" : "no";
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Asks the browser for a push address (permission must already be granted). */
export async function subscribe(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
}

export function toDevice(subscription: PushSubscription): DeviceInput {
  const { keys } = subscription.toJSON();
  return { endpoint: subscription.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" };
}
