import "server-only";
import { loadUserActivity } from "@/lib/data/core";
import { getMyGym } from "@/lib/data/gym";
import { buildStandings, friendsFrom, getSocial } from "@/lib/data/social";
import { addDays, dayIn, fromDbDate, minutesIn, safeTimeZone, startOfWeek, toDbDate, type DateStr } from "@/lib/dates";
import { joinWords, ordinal, plural } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { sendPush, type PushMessage } from "@/lib/push";
import { allowNotice } from "@/lib/rate-limit";
import { indexCheckIns, isScheduledOn, valueOn } from "@/lib/stats";

/*
 * Two kinds of notifications:
 *   - Timed (runReminders): the daily reminder and Monday's weekly result. A schedule calls
 *     /api/reminders every 15 minutes, and everyone who is due in their own timezone gets theirs.
 *   - Right away (notify...): friend requests and challenge invites, sent by the Server Actions.
 */

/** Monday at 9:00 AM */
const WEEKLY_MINUTES = 9 * 60;
/** If the schedule was down, a reminder can still come this many minutes late. After that it's skipped. */
const GRACE_MINUTES = 120;

type Person = { id: string; name: string; tz: string; today: DateStr };

const isDue = (now: number, time: number, today: DateStr, last: Date | null) =>
  now >= time && now < time + GRACE_MINUTES && (!last || fromDbDate(last) !== today);

/**
 * The "already handled" days to save when someone turns reminders on or picks another time:
 * a time that has passed counts as handled, so nothing arrives late the moment they save it.
 */
export function handledDays(timeZone: string, dailyMinutes: number) {
  const now = minutesIn(timeZone);
  const today = toDbDate(dayIn(timeZone));
  return {
    lastDailyOn: now >= dailyMinutes ? today : null,
    lastWeeklyOn: now >= WEEKLY_MINUTES ? today : null,
  };
}

/** Sends every timed reminder that is due now. Safe to call as often as you like. */
export async function runReminders(now = new Date()) {
  const everyone = await prisma.reminderSettings.findMany({
    where: { OR: [{ daily: true }, { weeklyResult: true }], user: { pushDevices: { some: {} } } },
    include: { user: { select: { name: true, timezone: true } } },
  });

  const jobs: (() => Promise<boolean>)[] = [];
  for (const settings of everyone) {
    const tz = safeTimeZone(settings.user.timezone);
    const person: Person = { id: settings.userId, name: settings.user.name, tz, today: dayIn(tz, now) };
    const minutes = minutesIn(tz, now);

    if (settings.daily && isDue(minutes, settings.dailyMinutes, person.today, settings.lastDailyOn)) {
      jobs.push(() => sendOnce(person, "lastDailyOn", () => dailyMessage(person, settings)));
    }
    if (
      settings.weeklyResult &&
      person.today === startOfWeek(person.today) &&
      isDue(minutes, WEEKLY_MINUTES, person.today, settings.lastWeeklyOn)
    ) {
      jobs.push(() => sendOnce(person, "lastWeeklyOn", () => weeklyMessage(person)));
    }
  }

  let sent = 0;
  let failed = 0;
  // A few at a time, so a busy moment doesn't use up the database connections.
  for (let i = 0; i < jobs.length; i += 5) {
    for (const result of await Promise.allSettled(jobs.slice(i, i + 5).map((job) => job()))) {
      if (result.status === "rejected") {
        failed += 1;
        console.error("A reminder failed.", result.reason);
      } else if (result.value) sent += 1;
    }
  }
  return { due: jobs.length, sent, failed };
}

/** Marks today as handled first, so two runs at the same moment can't both send. */
async function sendOnce(
  person: Person,
  field: "lastDailyOn" | "lastWeeklyOn",
  write: () => Promise<PushMessage | null>,
): Promise<boolean> {
  const today = toDbDate(person.today);
  const { count } = await prisma.reminderSettings.updateMany({
    where: { userId: person.id, OR: [{ [field]: null }, { [field]: { not: today } }] },
    data: { [field]: today },
  });
  if (count === 0) return false;
  const message = await write();
  return message ? (await sendPush(person.id, message)) > 0 : false;
}

/** What's left today, or null when the day is done (or nothing was scheduled). */
async function dailyMessage(
  { id, tz, today }: Person,
  settings: { challengeCheckIns: boolean; workouts: boolean },
): Promise<PushMessage | null> {
  const day = toDbDate(today);
  const [activity, { setup, plans }, challenges] = await Promise.all([
    loadUserActivity(id, tz, today),
    getMyGym({ id, tz, today }),
    settings.challengeCheckIns
      ? prisma.challenge.findMany({
          where: {
            // Gym challenges count workouts, which are in the list already.
            kind: "check-in",
            startDate: { lte: day },
            endDate: { gte: day },
            participants: { some: { userId: id, status: "JOINED" } },
            checkIns: { none: { userId: id, date: day } },
          },
          select: { title: true },
          orderBy: { startDate: "asc" },
        })
      : [],
  ]);
  const index = indexCheckIns(activity.checkIns);
  const habits = activity.habits.filter(
    (habit) =>
      isScheduledOn(habit, today) &&
      valueOn(index, habit.id, today) < habit.target &&
      // The Workout habit is covered by the workouts themselves.
      habit.id !== setup?.habit?.id,
  );
  const workouts = settings.workouts ? plans.filter((item) => item.progress.dueToday) : [];
  const total = habits.length + workouts.length + challenges.length;
  if (total === 0) return null;

  // Other people can see a lock screen, so private habits are only counted.
  const names = [
    ...(setup?.shareWorkouts ? workouts.map((item) => `${item.plan.name} workout`) : []),
    ...habits.filter((habit) => !habit.isPrivate).map((habit) => habit.name),
    ...challenges.map((challenge) => challenge.title),
  ];
  const hidden = total - names.length;
  const shown = names.slice(0, hidden || names.length > 4 ? 3 : 4);
  const more = names.length - shown.length;
  if (hidden && !more) shown.push(plural(hidden, "private habit"));
  else if (more) shown.push(`${more + hidden} more`);

  return {
    title: habits.length
      ? `${plural(habits.length + workouts.length, "habit")} left today`
      : workouts.length
        ? `${plural(workouts.length, "workout")} left today`
        : `${plural(challenges.length, "challenge check-in")} left today`,
    body: joinWords(shown),
    url: "/today",
    tag: "daily",
    hours: 4,
  };
}

/** Last week's place and score, or null for a week with nothing done. */
async function weeklyMessage(person: Person): Promise<PushMessage | null> {
  const from = friendsFrom(person.today);
  const viewer = { ...person, email: "", username: null, timezone: person.tz, locked: false };
  const [activity, social] = await Promise.all([loadUserActivity(person.id, person.tz, from), getSocial(viewer, from)]);
  const lastWeek = addDays(startOfWeek(person.today), -7);
  const standings = buildStandings(viewer, activity, from, social.friends, from, lastWeek);
  const place = standings.findIndex((entry) => entry.person.isYou);
  const { score } = standings[place];
  if (!score) return null;

  const base = { url: "/leaderboard?week=last", tag: "weekly", hours: 12 };
  if (standings.length === 1) {
    return { ...base, title: `You scored ${score}% last week`, body: "A new week starts today." };
  }
  if (place === 0) {
    return {
      ...base,
      title: "You won last week",
      body: `You scored ${score}%, ahead of ${plural(standings.length - 1, "friend")}. A new week starts today.`,
    };
  }
  const [winner] = standings;
  return {
    ...base,
    title: `You came ${ordinal(place + 1)} last week`,
    body: `You scored ${score}%. ${winner.person.name} won with ${winner.score}%.`,
  };
}

/** Runs after a Server Action has answered, so a problem here is logged and never shown. */
async function notify(
  toId: string,
  setting: "friendRequests" | "challengeInvites",
  limit: { key: string; max: number },
  message: PushMessage,
) {
  try {
    const wanted = await prisma.reminderSettings.findFirst({
      where: { userId: toId, [setting]: true, user: { pushDevices: { some: {} } } },
      select: { userId: true },
    });
    if (wanted && (await allowNotice(limit.key, limit.max))) await sendPush(toId, message);
  } catch (error) {
    console.error("Couldn't send a notification.", error);
  }
}

type Sender = { id: string; name: string };

export function notifyFriendRequest(from: Sender, toId: string) {
  return notify(toId, "friendRequests", { key: `friend:${from.id}:${toId}`, max: 1 }, {
    title: "New friend request",
    body: `${from.name} wants to compete with you.`,
    url: "/friends",
    tag: `friend-${from.id}`,
    hours: 24,
  });
}

export function notifyFriendAccepted(from: Sender, toId: string) {
  return notify(toId, "friendRequests", { key: `accepted:${from.id}:${toId}`, max: 1 }, {
    title: `${from.name} is now your friend`,
    body: "You're on each other's leaderboard.",
    url: "/leaderboard",
    tag: `friend-${from.id}`,
    hours: 24,
  });
}

export function notifyChallengeInvite(from: Sender, toId: string, challenge: { id: string; title: string }) {
  return notify(toId, "challengeInvites", { key: `invite:${from.id}:${toId}`, max: 5 }, {
    title: `${from.name} invited you to a challenge`,
    body: challenge.title,
    url: "/challenges",
    tag: `challenge-${challenge.id}`,
    hours: 24,
  });
}
