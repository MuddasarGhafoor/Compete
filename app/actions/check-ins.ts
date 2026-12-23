"use server";

import { refresh } from "next/cache";
import { getViewer, toHabitLite } from "@/lib/data/core";
import { addDays, isValidDay, toDbDate } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { isScheduledOn } from "@/lib/stats";
import { fail, ok, type ActionResult } from "@/lib/validation";

/**
 * Sets how much of each habit was done on a day (0 removes the check-in).
 * Only today and yesterday (in the user's timezone) can be changed.
 */
export async function setCheckIns(day: string, changes: { habitId: string; value: number }[]): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!isValidDay(day) || (day !== viewer.today && day !== addDays(viewer.today, -1))) {
    return fail("You can only check in for today or yesterday.");
  }

  const amounts = new Map(
    changes.slice(0, 50).map(({ habitId, value }) => [habitId, Math.max(0, Math.min(Math.round(Number(value) || 0), 10_000))]),
  );
  const habits = await prisma.habit.findMany({ where: { id: { in: [...amounts.keys()] }, userId: viewer.id } });
  const open = habits.filter((habit) => isScheduledOn(toHabitLite(habit, viewer.tz), day));

  const date = toDbDate(day);
  await prisma.$transaction(
    open.map(({ id: habitId }) => {
      const value = amounts.get(habitId) ?? 0;
      if (value === 0) return prisma.checkIn.deleteMany({ where: { habitId, date } });
      return prisma.checkIn.upsert({
        where: { habitId_date: { habitId, date } },
        create: { habitId, userId: viewer.id, date, value },
        update: { value },
      });
    }),
  );

  refresh();
  if (habits.length < amounts.size) return fail("That habit doesn't exist.");
  if (open.length < habits.length) return fail("That habit isn't scheduled for this day.");
  return ok();
}
