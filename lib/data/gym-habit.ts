import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { Viewer } from "@/lib/data/core";
import type { GymSetup, LinkedHabit } from "@/lib/data/gym";
import { addDays, dayIn, type DateStr } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import type { PastDays } from "@/lib/stats";

/** How the habit looks when it's made. People can rename it later. */
export const workoutHabit = { name: "Workout", icon: "dumbbell", target: 1, unit: null, isPrivate: false };

/**
 * The Workout habit: finished workouts count on the Today page through a normal habit whose days
 * follow the gym plans. Changes only count from `from`, so a new plan never turns earlier days
 * into missed ones.
 */
export function followPlans(
  viewer: Pick<Viewer, "id" | "tz" | "today">,
  setup: Pick<GymSetup, "trackHabit" | "shareWorkouts" | "habit">,
  days: number[],
  { from = viewer.today, order = 0 }: { from?: DateStr; order?: number } = {},
): Prisma.PrismaPromise<unknown>[] {
  const { habit } = setup;
  if (!setup.trackHabit) return [];

  if (!habit) {
    if (days.length === 0) return [];
    return [
      prisma.gymProfile.update({
        where: { userId: viewer.id },
        data: {
          habit: {
            create: {
              userId: viewer.id,
              ...workoutHabit,
              days,
              isPrivate: !setup.shareWorkouts,
              sortOrder: order,
            },
          },
        },
      }),
    ];
  }

  if (days.length === 0) {
    // Archived habits stop counting that day, so a workout done today still counts.
    if (habit.archivedAt) return [];
    const archivedAt = new Date(Date.now() + (from > viewer.today ? 86_400_000 : 0));
    return [prisma.habit.update({ where: { id: habit.id }, data: { archivedAt } })];
  }

  const { days: current, pastDays } = nextSchedule(viewer.tz, habit, days, from);
  return [prisma.habit.update({ where: { id: habit.id }, data: { days: current, pastDays, archivedAt: null } })];
}

function nextSchedule(tz: string, habit: LinkedHabit, days: number[], from: DateStr) {
  const past = [...((habit.pastDays as PastDays | null) ?? [])];
  const add = (until: DateStr, old: number[]) => {
    // Several changes on one day: only the schedule from before the first one is history.
    let before = old;
    while (past.length > 0 && past[past.length - 1].until >= until) before = past.pop()!.days;
    past.push({ until, days: before });
  };
  const archivedOn = habit.archivedAt ? dayIn(tz, habit.archivedAt) : null;
  if (archivedOn && archivedOn < from) {
    // The time without a plan was free.
    add(archivedOn, habit.days);
    past.push({ until: from, days: [] });
  } else if (dayIn(tz, habit.createdAt) < from) {
    add(from, habit.days);
  }
  return { days, pastDays: past.filter((item, index) => index === 0 || item.until > past[index - 1].until) };
}

/** The day a schedule change counts from: tomorrow if today's workout is already ticked off. */
export async function changeDay(viewer: Pick<Viewer, "today">, habit: LinkedHabit | null): Promise<DateStr> {
  if (!habit) return viewer.today;
  const ticked = await prisma.checkIn.count({
    where: { habitId: habit.id, date: new Date(`${viewer.today}T00:00:00.000Z`) },
  });
  return ticked > 0 ? addDays(viewer.today, 1) : viewer.today;
}
