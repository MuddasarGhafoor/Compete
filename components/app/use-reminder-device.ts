"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { removeDevice, saveDevice } from "@/app/actions/reminders";
import {
  currentSubscription,
  pushSupport,
  readChoice,
  subscribe,
  toDevice,
  writeChoice,
  type PushSupport,
} from "@/lib/push-client";

export type ReminderUser = { id: string; sessionId: string; publicKey: string };

type Browser = { support: PushSupport; permission: NotificationPermission; endpoint: string | null };

async function readBrowser(): Promise<Browser> {
  const support = pushSupport();
  if (support !== "yes") return { support, permission: "default", endpoint: null };
  const subscription = await currentSubscription().catch(() => null);
  return { support, permission: Notification.permission, endpoint: subscription?.endpoint ?? null };
}

/** Whether this browser gets the user's reminders, and turning that on or off. */
export function useReminderDevice(user: ReminderUser, endpoints: string[]) {
  const [browser, setBrowser] = useState<Browser | null>(null); // null = still checking
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let current = true;
    void readBrowser().then((next) => current && setBrowser(next));
    return () => {
      current = false;
    };
  }, []);

  const isOn =
    browser?.permission === "granted" && browser.endpoint !== null && endpoints.includes(browser.endpoint);

  const turnOn = () =>
    startTransition(async () => {
      try {
        if ((await Notification.requestPermission()) !== "granted") {
          setBrowser(await readBrowser());
          return;
        }
        // Start fresh: an address left over from before may have stopped working.
        await (await currentSubscription())?.unsubscribe();
        const subscription = await subscribe(user.publicKey);
        const result = await saveDevice(toDevice(subscription));
        if (result.ok) {
          writeChoice({ userId: user.id, saved: `${user.sessionId} ${subscription.endpoint}` });
          toast.success(result.message);
        } else {
          await subscription.unsubscribe();
          toast.error(result.error);
        }
      } catch (error) {
        console.error(error);
        toast.error("Your browser couldn't turn on notifications. Check its settings, or try another browser.");
      }
      setBrowser(await readBrowser());
    });

  const turnOff = () =>
    startTransition(async () => {
      const subscription = await currentSubscription().catch(() => null);
      if (subscription) {
        const result = await removeDevice(subscription.endpoint);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        await subscription.unsubscribe().catch(() => false);
        toast.success(result.message);
      }
      if (readChoice()?.userId === user.id) writeChoice(null);
      setBrowser(await readBrowser());
    });

  return { browser, isOn, pending, turnOn, turnOff };
}
