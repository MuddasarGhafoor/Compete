import "server-only";
import type { Viewer } from "@/lib/data/core";
import { addDays, dayIn, fromDbDate, startOfWeek, toDbDate, type DateStr } from "@/lib/dates";
import type { LevelNumber } from "@/lib/gym/exercises";
import type { GoalId } from "@/lib/gym/goals";
import { getPlan, planWorkouts, type Plan, type PlanSetup, type Workout } from "@/lib/gym/plans";
import { planProgress, type ExerciseHistory, type GymWeek, type PlanProgress } from "@/lib/gym/progress";
import type { OtherPlan } from "@/lib/gym/schedule";
import type { Units } from "@/lib/gym/units";
import { prisma } from "@/lib/prisma";

export type GymSetup = PlanSetup & {
  goal: GoalId;
  units: Units;
  shareWorkouts: boolean;
  trackHabit: boolean;
  habit: LinkedHabit | null;
};
export type LinkedHabit = { id: string; days: number[]; pastDays: unknown; createdAt: Date; archivedAt: Date | null };

export type MyPlan = {
  id: string;
  plan: Plan;
  level: LevelNumber;
  /** Chosen weekdays, 0 = Monday */
  days: number[];
  /** Since when these weekdays count */
  daysFrom: DateStr;
  startedOn: DateStr;
  workouts: Workout[];
  progress: PlanProgress;
};

type ProfileRow = Omit<GymSetup, "habit"> & {
  habitId: string | null;
  days: number[] | null;
  pastDays: unknown;
  createdAt: Date | null;
  archivedAt: Date | null;
};
type PlanRow = {
  id: string;
  plan: string;
  level: number;
  days: number[];
  daysFrom: Date;
  createdAt: Date;
  finished: { number: number; date: DateStr }[];
};

/** The viewer's gym setup (null before the first visit's questions) and the plans they're doing. */
export async function getMyGym(viewer: Pick<Viewer, "id" | "tz" | "today">): Promise<{ setup: GymSetup | null; plans: MyPlan[] }> {
  // Written by hand so each one is a single trip to the database (Prisma's `include` needs two).
  const [[profile], rows] = await Promise.all([
    prisma.$queryRaw<ProfileRow[]>`
      select g.figure, g.level, g.gear, g.goal, g.units, g."shareWorkouts", g."trackHabit",
        h.id as "habitId", h.days, h."pastDays", h."createdAt", h."archivedAt"
      from gym_profile g left join habit h on h.id = g."habitId"
      where g."userId" = ${viewer.id}`,
    prisma.$queryRaw<PlanRow[]>`
      select p.id, p.plan, p.level, p.days, p."daysFrom", p."createdAt",
        coalesce((select json_agg(json_build_object('number', w.number, 'date', w.date)) from gym_workout w
          where w."gymPlanId" = p.id), '[]') as finished
      from gym_plan p where p."userId" = ${viewer.id}
      order by p."createdAt"`,
  ]);
  if (!profile) return { setup: null, plans: [] };
  const { habitId, days: habitDays, pastDays, createdAt, archivedAt, ...answers } = profile;
  const setup: GymSetup = {
    ...answers,
    habit: habitId ? { id: habitId, days: habitDays!, pastDays, createdAt: createdAt!, archivedAt } : null,
  };
  const plans = rows.flatMap((row): MyPlan[] => {
    const plan = getPlan(row.plan);
    if (!plan || row.days.length === 0) return [];
    const level = row.level as LevelNumber;
    const days = [...row.days].sort((a, b) => a - b);
    const workouts = planWorkouts(plan, { ...setup, level }, days);
    return [
      {
        id: row.id,
        plan,
        level,
        days,
        daysFrom: fromDbDate(row.daysFrom),
        startedOn: dayIn(viewer.tz, row.createdAt),
        workouts,
        progress: planProgress(workouts, days, row.finished, viewer.today),
      },
    ];
  });
  return { setup, plans };
}

/** Plans that still have workouts left, except one. */
export const otherPlans = (plans: MyPlan[], except?: string): OtherPlan[] =>
  plans
    .filter((item) => item.progress.next && item.plan.id !== except)
    .map(({ plan, days }) => ({ id: plan.id, name: plan.name, days }));

/** Workouts and time per week, newest first. */
export async function getGymWeeks(userId: string): Promise<GymWeek[]> {
  const rows = await prisma.$queryRaw<{ week: Date; workouts: number; seconds: number }[]>`
    select date_trunc('week', "date"::timestamp)::date as week, count(*)::int as workouts, sum("seconds")::int as seconds
    from "gym_workout" where "userId" = ${userId}
    group by 1 order by 1 desc`;
  return rows.map((row) => ({ ...row, week: fromDbDate(row.week) }));
}

export type PastWorkout = {
  id: string;
  plan: string;
  name: string;
  number: number;
  date: DateStr;
  seconds: number;
  exercises: number;
};

export async function getWorkoutsSince(userId: string, from: DateStr): Promise<PastWorkout[]> {
  const rows = await prisma.gymWorkout.findMany({
    where: { userId, date: { gte: toDbDate(from) } },
    orderBy: { createdAt: "desc" },
    select: { id: true, plan: true, number: true, date: true, seconds: true, exercises: true },
  });
  return rows.map((row) => ({ ...row, name: getPlan(row.plan)?.name ?? "Workout", date: fromDbDate(row.date) }));
}

/** First, best and last result of every exercise someone has done (one small row each). */
export function getExerciseHistory(userId: string): Promise<ExerciseHistory[]> {
  return prisma.$queryRaw<ExerciseHistory[]>`
    with done as (
      select r.exercise, r.weight, w."createdAt" as at, (select max(value) from unnest(r.sets) as value) as top
      from gym_result r join gym_workout w on w.id = r."workoutId"
      where r."userId" = ${userId}
    )
    select exercise, count(*)::int as times,
      (array_agg(top order by at))[1] as first,
      max(top) as best,
      (array_agg(top order by at desc))[1] as last,
      max(weight) as heaviest,
      (array_agg(weight order by at desc) filter (where weight is not null))[1] as "lastWeight"
    from done where top > 0
    group by exercise
    order by max(at) desc`;
}

/** Everything on the Progress tab. */
export async function getGymProgress(viewer: Viewer) {
  const [gym, weeks, workouts, history, weights, plansFinished] = await Promise.all([
    getMyGym(viewer),
    getGymWeeks(viewer.id),
    getWorkoutsSince(viewer.id, addDays(startOfWeek(viewer.today), -7 * 26)),
    getExerciseHistory(viewer.id),
    prisma.bodyWeight.findMany({
      where: { userId: viewer.id, date: { gte: toDbDate(addDays(viewer.today, -365)) } },
      orderBy: { date: "asc" },
      select: { date: true, weight: true },
    }),
    prisma.gymWorkout.count({ where: { userId: viewer.id, finishedPlan: true } }),
  ]);
  return {
    ...gym,
    weeks,
    workouts,
    history,
    plansFinished,
    weights: weights.map((row) => ({ date: fromDbDate(row.date), weight: row.weight })),
  };
}
