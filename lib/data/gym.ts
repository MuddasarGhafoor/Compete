import "server-only";
import type { Viewer } from "@/lib/data/core";
import { fromDbDate, type DateStr } from "@/lib/dates";
import type { LevelNumber } from "@/lib/gym/exercises";
import { getPlan, planDays, type Plan, type PlanSetup, type Workout } from "@/lib/gym/plans";
import { planProgress, type GymWeek, type PlanProgress } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/rig";
import { prisma } from "@/lib/prisma";

export type MyPlan = {
  id: string;
  plan: Plan;
  level: LevelNumber;
  days: (Workout | null)[];
  progress: PlanProgress;
};
export type RecentWorkout = { id: string; name: string; day: number; date: DateStr; seconds: number; exercises: number };

const planColumns = {
  id: true,
  plan: true,
  level: true,
  workouts: { select: { day: true, date: true } },
} as const;

const loadProfile = (userId: string) =>
  prisma.gymProfile.findUnique({ where: { userId }, select: { figure: true, level: true, gear: true } });

type ProfileRow = Awaited<ReturnType<typeof loadProfile>>;
type PlanRow = { id: string; plan: string; level: number; workouts: { day: number; date: Date }[] };

function toSetup(row: NonNullable<ProfileRow>): PlanSetup {
  return { figure: row.figure as Figure, level: row.level as LevelNumber, gear: row.gear };
}

function toMyPlan(row: PlanRow, setup: PlanSetup, today: DateStr): MyPlan | null {
  const plan = getPlan(row.plan);
  if (!plan) return null;
  const level = row.level as LevelNumber;
  const days = planDays(plan, { ...setup, level });
  const finished = row.workouts.map((item) => ({ day: item.day, date: fromDbDate(item.date) }));
  return { id: row.id, plan, level, days, progress: planProgress(days, finished, today) };
}

/** Everything on the Gym page. `setup` is null until the first visit's questions are answered. */
export async function getGym(viewer: Viewer) {
  const [profile, rows, weeks, recent] = await Promise.all([
    loadProfile(viewer.id),
    prisma.gymPlan.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" }, select: planColumns }),
    prisma.$queryRaw<{ week: Date; workouts: number; seconds: number }[]>`
      select date_trunc('week', "date"::timestamp)::date as week, count(*)::int as workouts, sum("seconds")::int as seconds
      from "gym_workout" where "userId" = ${viewer.id}
      group by 1 order by 1 desc`,
    prisma.gymWorkout.findMany({
      where: { userId: viewer.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, plan: true, day: true, date: true, seconds: true, exercises: true },
    }),
  ]);
  const setup = profile ? toSetup(profile) : null;
  return {
    setup,
    plans: setup ? rows.flatMap((row) => toMyPlan(row, setup, viewer.today) ?? []) : [],
    weeks: weeks.map((row): GymWeek => ({ ...row, week: fromDbDate(row.week) })),
    recent: recent.map(
      ({ plan, date, ...row }): RecentWorkout => ({ ...row, name: getPlan(plan)?.name ?? "Workout", date: fromDbDate(date) }),
    ),
  };
}

/** One plan's page: the viewer's setup and, if they're doing the plan, where they are in it. */
export async function getGymPlan(viewer: Viewer, planId: string) {
  const [profile, row] = await Promise.all([
    loadProfile(viewer.id),
    prisma.gymPlan.findUnique({ where: { userId_plan: { userId: viewer.id, plan: planId } }, select: planColumns }),
  ]);
  const setup = profile ? toSetup(profile) : null;
  return { setup, mine: setup && row ? toMyPlan(row, setup, viewer.today) : null };
}

export async function getGymSetup(viewer: Viewer): Promise<PlanSetup | null> {
  const profile = await loadProfile(viewer.id);
  return profile ? toSetup(profile) : null;
}
