"use client";

import { useEffect } from "react";
import { saveDevice } from "@/app/actions/reminders";
import { currentSubscription, pushSupport, readChoice, subscribe, toDevice, writeChoice } from "@/lib/push-client";

type ReminderSyncProps = { userId: string; sessionId: string; publicKey: string };

/**
 * Keeps reminders on for someone who turned them on in this browser. The server forgets a device
 * when its session ends (signing out, a new password), and browsers sometimes change its address.
 * Does nothing for everyone else, and asks the server only when something changed. Renders nothing.
 */
export function ReminderSync({ userId, sessionId, publicKey }: ReminderSyncProps) {
  useEffect(() => {
    async function sync() {
      if (readChoice()?.userId !== userId || pushSupport() !== "yes" || Notification.permission !== "granted") return;
      const subscription = (await currentSubscription()) ?? (await subscribe(publicKey));
      const saved = `${sessionId} ${subscription.endpoint}`;
      if (readChoice()?.saved === saved) return;
      const result = await saveDevice(toDevice(subscription), true);
      if (result.ok) writeChoice({ userId, saved });
    }
    sync().catch(() => {
      // Tried again the next time the app opens.
    });
  }, [userId, sessionId, publicKey]);

  return null;
}
