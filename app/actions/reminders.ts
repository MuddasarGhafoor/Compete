"use server";

import { refresh } from "next/cache";
import { getViewer } from "@/lib/data/core";
import { prisma } from "@/lib/prisma";
import { isPushEndpoint, sendPush } from "@/lib/push";
import { allowNotice } from "@/lib/rate-limit";
import { isReminderTime } from "@/lib/reminder-times";
import { handledDays } from "@/lib/reminders";
import { fail, ok, type ActionResult } from "@/lib/validation";

export type DeviceInput = { endpoint: string; p256dh: string; auth: string };

const MAX_DEVICES = 10;

/**
 * Saves this browser so it gets the user's notifications. `quiet` is the automatic version that
 * runs when the app opens (see ReminderSync): it only keeps an existing choice working.
 */
export async function saveDevice(input: DeviceInput, quiet = false): Promise<ActionResult> {
  const viewer = await getViewer();
  const { endpoint, p256dh, auth } = input;
  const isKey = (value: unknown, bytes: number) =>
    typeof value === "string" && /^[\w-]+$/.test(value) && Buffer.from(value, "base64url").length === bytes;
  if (typeof endpoint !== "string" || !isPushEndpoint(endpoint) || !isKey(p256dh, 65) || !isKey(auth, 16)) {
    return fail("This browser's notifications aren't supported.");
  }

  const device = { userId: viewer.id, sessionId: viewer.sessionId ?? null, p256dh, auth };
  try {
    await prisma.pushDevice.upsert({ where: { endpoint }, create: { endpoint, ...device }, update: device });
  } catch (error) {
    console.error(error);
    return fail("Couldn't turn on reminders. Try again.");
  }
  if (quiet) return ok();

  const [settings, extra] = await Promise.all([
    prisma.reminderSettings.findUnique({ where: { userId: viewer.id }, select: { dailyMinutes: true } }),
    prisma.pushDevice.findMany({
      where: { userId: viewer.id },
      orderBy: { createdAt: "desc" },
      skip: MAX_DEVICES,
      select: { id: true },
    }),
  ]);
  const handled = handledDays(viewer.tz, settings?.dailyMinutes ?? 1200);
  await Promise.all([
    prisma.reminderSettings.upsert({
      where: { userId: viewer.id },
      create: { userId: viewer.id, ...handled },
      update: handled,
    }),
    extra.length ? prisma.pushDevice.deleteMany({ where: { id: { in: extra.map((row) => row.id) } } }) : null,
  ]);
  refresh();
  return ok("Reminders are on");
}

export async function removeDevice(endpoint: string): Promise<ActionResult> {
  const viewer = await getViewer();
  await prisma.pushDevice.deleteMany({ where: { endpoint: String(endpoint), userId: viewer.id } });
  refresh();
  return ok("Reminders are off on this device");
}

const switches = ["daily", "workouts", "challengeCheckIns", "friendRequests", "challengeInvites", "weeklyResult"] as const;
export type ReminderChoices = Record<(typeof switches)[number], boolean> & { dailyMinutes: number };

export async function updateReminders(change: Partial<ReminderChoices>): Promise<ActionResult> {
  const viewer = await getViewer();
  const data: Partial<ReminderChoices> = {};
  for (const key of switches) if (typeof change[key] === "boolean") data[key] = change[key];
  if (change.dailyMinutes !== undefined) {
    if (!isReminderTime(change.dailyMinutes)) return fail("Pick a time from the list.");
    data.dailyMinutes = change.dailyMinutes;
  }

  // A new time, or switching the daily reminder on, decides again whether today's is still to come.
  let handled = {};
  if (data.dailyMinutes !== undefined || data.daily) {
    const current = await prisma.reminderSettings.findUnique({
      where: { userId: viewer.id },
      select: { dailyMinutes: true },
    });
    const { lastDailyOn } = handledDays(viewer.tz, data.dailyMinutes ?? current?.dailyMinutes ?? 1200);
    handled = { lastDailyOn };
  }
  await prisma.reminderSettings.upsert({
    where: { userId: viewer.id },
    create: { userId: viewer.id, ...data, ...handled },
    update: { ...data, ...handled },
  });
  refresh();
  return ok();
}

/** Closes the offer on the Today page for good (having a settings row means "already asked"). */
export async function closeReminderOffer(): Promise<ActionResult> {
  const viewer = await getViewer();
  await prisma.reminderSettings.upsert({ where: { userId: viewer.id }, create: { userId: viewer.id }, update: {} });
  refresh();
  return ok();
}

export async function sendTestReminder(): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!(await allowNotice(`test:${viewer.id}`, 20))) return fail("That's enough tests for today.");
  const sent = await sendPush(viewer.id, {
    title: "Reminders work",
    body: "This is how Compete will reach you.",
    url: "/today",
    tag: "test",
    hours: 1,
  });
  if (sent === 0) return fail("The notification couldn't be sent. Turn reminders off and on again.");
  return ok("Sent. It should show up in a few seconds.");
}
