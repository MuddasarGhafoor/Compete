import { addDays, startOfWeek, type DateStr } from "@/lib/dates";
import type { Workout } from "./plans";

export type DoneDay = { day: number; date: DateStr };

export type PlanProgress = {
  /** Plan days that are finished */
  done: Set<number>;
  /** The next workout; null when the plan is finished */
  next: Workout | null;
  /** The first day it should be done, so rest days are real days off */
  nextOn: DateStr;
  /** Already did a workout of this plan today */
  trainedToday: boolean;
  /** 0-100, by workouts */
  percent: number;
};

/** Where someone is in a plan. Missed days don't matter: the plan simply waits. */
export function planProgress(days: (Workout | null)[], finished: DoneDay[], today: DateStr): PlanProgress {
  const workouts = days.filter((day) => day !== null);
  const done = new Set(finished.map((item) => item.day));
  // A level change can move the rest days, so continue after the last finished day.
  const lastDay = Math.max(0, ...done);
  const lastDate = finished.reduce((latest, item) => (item.date > latest ? item.date : latest), "");
  const next = workouts.find((workout) => workout.day > lastDay) ?? null;
  const wait = next && lastDay > 0 ? addDays(lastDate, next.day - lastDay) : today;
  const passed = workouts.filter((workout) => workout.day <= lastDay).length;
  return {
    done,
    next,
    nextOn: wait > today ? wait : today,
    trainedToday: lastDate === today,
    percent: Math.round((passed / workouts.length) * 100),
  };
}

export type GymWeek = { week: DateStr; workouts: number; seconds: number };

/** Weeks in a row with at least one workout. This week only counts once it has one. */
export function weekStreak(weeks: GymWeek[], today: DateStr): number {
  const active = new Set(weeks.filter((item) => item.workouts > 0).map((item) => item.week));
  let week = startOfWeek(today);
  if (!active.has(week)) week = addDays(week, -7);
  let streak = 0;
  for (; active.has(week); week = addDays(week, -7)) streak++;
  return streak;
}
