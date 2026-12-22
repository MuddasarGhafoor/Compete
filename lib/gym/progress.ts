import { addDays, dayRange, startOfWeek, weekdayIndex, type DateStr } from "@/lib/dates";
import type { Workout } from "./plans";

export type DoneWorkout = { number: number; date: DateStr };

export type PlanProgress = {
  /** Numbers of the finished workouts */
  done: Set<number>;
  /** The next workout; null when the plan is finished */
  next: Workout | null;
  /** The next chosen weekday, today included */
  nextOn: DateStr;
  /** Already did a workout of this plan today */
  trainedToday: boolean;
  dueToday: boolean;
  /** 0-100, by workouts */
  percent: number;
};

/** Where someone is in a plan. Missed days don't matter: the plan simply waits. */
export function planProgress(workouts: Workout[], days: number[], finished: DoneWorkout[], today: DateStr): PlanProgress {
  const done = new Set(finished.map((item) => item.number));
  const last = Math.max(0, ...done);
  const next = workouts.find((workout) => workout.number > last) ?? null;
  const trainedToday = finished.some((item) => item.date === today);
  const from = trainedToday ? addDays(today, 1) : today;
  const nextOn = dayRange(from, addDays(from, 6)).find((day) => days.includes(weekdayIndex(day))) ?? from;
  return {
    done,
    next,
    nextOn,
    trainedToday,
    dueToday: next !== null && nextOn === today,
    percent: Math.round((Math.min(last, workouts.length) / workouts.length) * 100),
  };
}

/** How many workouts someone planned in a week. A plan started on Thursday counts from Thursday. */
export function plannedInWeek(plans: { days: number[]; startedOn: DateStr }[], week: DateStr): number {
  return plans.reduce((sum, plan) => sum + plan.days.filter((day) => addDays(week, day) >= plan.startedOn).length, 0);
}

export type CalendarDay = {
  date: DateStr;
  /** Names of the finished workouts */
  done: string[];
  /** Names of the plans that wanted a workout this day (and didn't get one) */
  planned: string[];
  state: "done" | "missed" | "planned" | "rest";
};

/** What happened, and what's planned, on each day from `from` to `to`. */
export function gymCalendar(
  from: DateStr,
  to: DateStr,
  today: DateStr,
  plans: { id: string; name: string; days: number[]; daysFrom: DateStr; finished: boolean }[],
  workouts: { plan: string; name: string; date: DateStr }[],
): CalendarDay[] {
  return dayRange(from, to).map((date) => {
    const here = workouts.filter((workout) => workout.date === date);
    const planned = plans.filter(
      (plan) =>
        !plan.finished &&
        date >= plan.daysFrom &&
        plan.days.includes(weekdayIndex(date)) &&
        !here.some((workout) => workout.plan === plan.id),
    );
    const state = here.length > 0 ? "done" : planned.length === 0 ? "rest" : date < today ? "missed" : "planned";
    return { date, done: here.map((workout) => workout.name), planned: planned.map((plan) => plan.name), state };
  });
}

export type GymWeek = { week: DateStr; workouts: number; seconds: number };

const trainedWeeks = (weeks: GymWeek[]) => new Set(weeks.filter((item) => item.workouts > 0).map((item) => item.week));

/** Weeks in a row with at least one workout. This week only counts once it has one. */
export function weekStreak(weeks: GymWeek[], today: DateStr): number {
  const active = trainedWeeks(weeks);
  let week = startOfWeek(today);
  if (!active.has(week)) week = addDays(week, -7);
  let streak = 0;
  for (; active.has(week); week = addDays(week, -7)) streak++;
  return streak;
}

export function bestWeekStreak(weeks: GymWeek[]): number {
  const active = trainedWeeks(weeks);
  let best = 0;
  for (const week of active) {
    if (active.has(addDays(week, -7))) continue;
    let run = 1;
    while (active.has(addDays(week, run * 7))) run++;
    best = Math.max(best, run);
  }
  return best;
}

/** What someone has done of one exercise so far. */
export type ExerciseHistory = {
  exercise: string;
  /** Workouts with this exercise */
  times: number;
  /** Best set of the first workout, of all workouts and of the last one (times or seconds) */
  first: number;
  best: number;
  last: number;
  /** Kilograms, for dumbbell exercises */
  heaviest: number | null;
  lastWeight: number | null;
};

export type GymAchievement = { id: string; title: string; description: string; earned: boolean };

export function gymAchievements(input: {
  workouts: number;
  minutes: number;
  bestWeekStreak: number;
  plansFinished: number;
  history: ExerciseHistory[];
}): GymAchievement[] {
  const improved = input.history.filter((item) => item.best > item.first).length;
  return [
    { id: "gym-first", title: "Warmed up", description: "Finish your first workout", earned: input.workouts >= 1 },
    { id: "gym-10", title: "Regular", description: "Finish 10 workouts", earned: input.workouts >= 10 },
    { id: "gym-50", title: "Half a hundred", description: "Finish 50 workouts", earned: input.workouts >= 50 },
    { id: "gym-weeks", title: "Four in a row", description: "Train 4 weeks in a row", earned: input.bestWeekStreak >= 4 },
    { id: "gym-best", title: "Better than before", description: "Beat your first result in 5 exercises", earned: improved >= 5 },
    { id: "gym-hours", title: "Ten hours", description: "Train for 10 hours in total", earned: input.minutes >= 600 },
    { id: "gym-plan", title: "All the way", description: "Finish a whole plan", earned: input.plansFinished >= 1 },
  ];
}
