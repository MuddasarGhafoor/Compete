"use server";

import { refresh } from "next/cache";
import { getViewer, toHabitLite, type Viewer } from "@/lib/data/core";
import { getMyGym, type GymSetup, type MyPlan } from "@/lib/data/gym";
import { changeDay, followPlans, workoutHabit } from "@/lib/data/gym-habit";
import { addDays, startOfWeek, toDbDate, type DateStr } from "@/lib/dates";
import { gearChoices } from "@/lib/gym/exercises";
import { goals } from "@/lib/gym/goals";
import { isLevel } from "@/lib/gym/levels";
import { getPlan } from "@/lib/gym/plans";
import { plannedInWeek } from "@/lib/gym/progress";
import { cleanDays, MAX_PLANS, PLAN_WEEKS } from "@/lib/gym/schedule";
import { isUnits, toKg } from "@/lib/gym/units";
import { prisma } from "@/lib/prisma";
import { isScheduledOn } from "@/lib/stats";
import { fail, ok, type ActionResult } from "@/lib/validation";

// --- Setup ---------------------------------------------------------------------------------------

export type SetupInput = Partial<Pick<GymSetup, "figure" | "goal" | "level" | "gear" | "units" | "shareWorkouts" | "trackHabit">>;

/** Saves the first visit's answers, or changes one of them later. */
export async function saveGymSetup(input: SetupInput): Promise<ActionResult> {
  const viewer = await getViewer();
  const { figure, goal, level, gear, units, shareWorkouts, trackHabit } = input;
  if (figure !== undefined && figure !== "boy" && figure !== "girl") return fail("Pick a boy or a girl.");
  if (goal !== undefined && !goals.some((item) => item.id === goal)) return fail("Pick a goal.");
  if (level !== undefined && !isLevel(level)) return fail("Pick a level.");
  if (units !== undefined && !isUnits(units)) return fail("Pick kilograms or pounds.");
  const data = {
    ...(figure && { figure }),
    ...(goal && { goal }),
    ...(level && { level }),
    ...(units && { units }),
    ...(Array.isArray(gear) && { gear: gearChoices.map((item) => item.id).filter((id) => gear.includes(id)) }),
    ...(typeof shareWorkouts === "boolean" && { shareWorkouts }),
    ...(typeof trackHabit === "boolean" && { trackHabit }),
  };

  const { setup, plans } = await getMyGym(viewer);
  if (!setup) {
    if (!figure || !level) return fail("Answer all the questions first.");
    await prisma.gymProfile.create({ data: { ...data, userId: viewer.id, figure, level } });
    refresh();
    return ok();
  }

  const habit = setup.habit;
  await prisma.$transaction([
    prisma.gymProfile.update({ where: { userId: viewer.id }, data }),
    ...(trackHabit === false && habit && !habit.archivedAt
      ? [prisma.habit.update({ where: { id: habit.id }, data: { archivedAt: new Date() } })]
      : []),
    ...(typeof shareWorkouts === "boolean" && habit
      ? [prisma.habit.update({ where: { id: habit.id }, data: { isPrivate: !shareWorkouts } })]
      : []),
    ...(trackHabit === true && !setup.trackHabit
      ? followPlans(viewer, { ...setup, trackHabit: true }, daysOf(plans), { order: await habitCount(viewer.id) })
      : []),
  ]);
  refresh();
  return ok("Saved");
}

// --- Plans ---------------------------------------------------------------------------------------

const habitCount = (userId: string) => prisma.habit.count({ where: { userId, archivedAt: null } });

/** Every weekday with a workout in the plans that aren't finished. */
const daysOf = (plans: Pick<MyPlan, "plan" | "days" | "progress">[], except?: string) =>
  cleanDays(plans.filter((item) => item.progress.next && item.plan.id !== except).flatMap((item) => item.days));

/** Keeps this week's number of planned workouts, for the leaderboard. It never goes down during the week. */
function savePlanned(viewer: Viewer, plans: { days: number[]; startedOn: DateStr }[]) {
  const week = startOfWeek(viewer.today);
  return prisma.$executeRaw`
    insert into gym_week ("userId", week, planned) values (${viewer.id}, ${week}::date, ${plannedInWeek(plans, week)})
    on conflict ("userId", week) do update set planned = greatest(gym_week.planned, excluded.planned)`;
}

export type PlanChoice = { level: number; days: number[] };

/** Starts a plan, or starts it again from the first workout. Finished workouts stay in the history. */
export async function startGymPlan(planId: string, choice: PlanChoice): Promise<ActionResult> {
  const viewer = await getViewer();
  const plan = getPlan(String(planId));
  const days = cleanDays(choice.days);
  if (!plan || !isLevel(choice.level)) return fail("That plan doesn't exist.");
  if (days.length === 0) return fail("Pick at least one day.");

  const { setup, plans } = await getMyGym(viewer);
  if (!setup) return fail("Answer the setup questions first.");
  const others = plans.filter((item) => item.plan.id !== plan.id && item.progress.next);
  if (others.length >= MAX_PLANS) return fail(`You can do up to ${MAX_PLANS} plans at the same time. Leave one first.`);

  const [from, order] = await Promise.all([changeDay(viewer, setup.habit), habitCount(viewer.id)]);
  await prisma.$transaction([
    prisma.gymPlan.deleteMany({ where: { userId: viewer.id, plan: plan.id } }),
    prisma.gymPlan.create({
      data: { userId: viewer.id, plan: plan.id, level: choice.level, days, daysFrom: toDbDate(viewer.today) },
    }),
    savePlanned(viewer, [...others, { days, startedOn: viewer.today }]),
    ...followPlans(viewer, setup, cleanDays([...daysOf(others), ...days]), { from, order }),
  ]);
  refresh();
  return ok(`${plan.name} started`);
}

/** Changes a plan's weekdays or level. Finished workouts keep counting. */
export async function changeGymPlan(planId: string, choice: PlanChoice): Promise<ActionResult> {
  const viewer = await getViewer();
  const days = cleanDays(choice.days);
  if (!isLevel(choice.level)) return fail("Pick a level.");
  if (days.length === 0) return fail("Pick at least one day.");
  const { setup, plans } = await getMyGym(viewer);
  const mine = plans.find((item) => item.plan.id === planId);
  if (!setup || !mine) return fail("You're not doing this plan.");

  const total = days.length * PLAN_WEEKS;
  const done = Math.max(0, ...mine.progress.done);
  if (mine.progress.next && done >= total) {
    return fail(`That makes the plan ${total} workouts long, and you've already done ${done}. Pick more days.`);
  }

  const sameDays = days.join() === mine.days.join();
  const from = sameDays ? viewer.today : await changeDay(viewer, setup.habit);
  await prisma.$transaction([
    prisma.gymPlan.update({
      where: { id: mine.id },
      data: { level: choice.level, days, ...(!sameDays && { daysFrom: toDbDate(viewer.today) }) },
    }),
    ...(sameDays
      ? []
      : [
          savePlanned(viewer, plans.filter((item) => item.progress.next).map((item) => (item === mine ? { ...item, days } : item))),
          ...followPlans(viewer, setup, cleanDays([...daysOf(plans, mine.plan.id), ...days]), { from }),
        ]),
  ]);
  refresh();
  return ok("Plan changed");
}

export async function leaveGymPlan(planId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  const { setup, plans } = await getMyGym(viewer);
  const mine = plans.find((item) => item.plan.id === planId);
  if (!setup || !mine) return ok("You left the plan");
  const from = await changeDay(viewer, setup.habit);
  await prisma.$transaction([
    prisma.gymPlan.delete({ where: { id: mine.id } }),
    ...(mine.progress.next ? followPlans(viewer, setup, daysOf(plans, mine.plan.id), { from }) : []),
  ]);
  refresh();
  return ok("You left the plan");
}

// --- Workouts ------------------------------------------------------------------------------------

export type FinishedWorkout = {
  id: string;
  plan: string;
  number: number;
  seconds: number;
  results: { exercise: string; sets: number[]; weight: number | null }[];
};

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/** Saves a finished workout. `id` comes from the browser, so trying again never counts twice. */
export async function finishWorkout(input: FinishedWorkout): Promise<ActionResult> {
  const viewer = await getViewer();
  const { id, number, seconds } = input;
  if (typeof id !== "string" || !UUID.test(id) || !Number.isInteger(number) || !Number.isInteger(seconds)) {
    return fail("This workout couldn't be saved.");
  }
  const { setup, plans } = await getMyGym(viewer);
  const mine = plans.find((item) => item.plan.id === input.plan);
  if (!setup || !mine) return fail("You're not doing this plan anymore.");
  const workout = mine.workouts[number - 1];
  if (!workout) return fail("That workout doesn't exist.");
  const { done, next } = mine.progress;
  if (!done.has(number) && number !== next?.number) return fail("Finish the earlier workouts first.");

  const results = workout.items.flatMap((item) => {
    const result = Array.isArray(input.results) ? input.results.find((other) => other?.exercise === item.exercise.id) : null;
    if (!result || !Array.isArray(result.sets)) return [];
    const most = item.exercise.unit === "seconds" ? 600 : 300;
    const sets = result.sets
      .slice(0, item.sets * 2)
      .filter((value) => Number.isInteger(value) && value > 0)
      .map((value) => Math.min(value, most));
    const { weight } = result;
    const lifted = item.exercise.gear === "dumbbells" && typeof weight === "number" && weight > 0 && weight <= 100;
    return sets.length > 0 ? [{ exercise: item.exercise.id, sets, weight: lifted ? weight : null }] : [];
  });
  if (results.length === 0) return fail("Do at least one exercise to finish the workout.");

  // Someone may leave the page open for hours; that isn't training time.
  const longest = Math.max(20, workout.minutes * 2) * 60;
  const date = toDbDate(viewer.today);
  const last = number === next?.number && number === mine.workouts.length;
  const stillDue = plans.some((item) => item !== mine && item.progress.dueToday);
  const { habit } = setup;
  const others = plans.filter((item) => item !== mine);

  await prisma.$transaction([
    prisma.gymWorkout.createMany({
      data: {
        id,
        userId: viewer.id,
        gymPlanId: mine.id,
        plan: mine.plan.id,
        level: mine.level,
        number,
        date,
        seconds: Math.min(longest, Math.max(1, seconds)),
        exercises: results.length,
        finishedPlan: last,
      },
      skipDuplicates: true,
    }),
    prisma.gymResult.createMany({
      data: results.map((result) => ({ ...result, workoutId: id, userId: viewer.id, date })),
      skipDuplicates: true,
    }),
    savePlanned(viewer, plans.filter((item) => item.progress.next)),
    // The Workout habit is done once nothing else is planned for today.
    ...(habit && setup.trackHabit && !stillDue && isScheduledOn(toHabitLite({ ...habit, ...workoutHabit }, viewer.tz), viewer.today)
      ? [
          prisma.checkIn.upsert({
            where: { habitId_date: { habitId: habit.id, date } },
            create: { habitId: habit.id, userId: viewer.id, date },
            update: {},
          }),
        ]
      : []),
    ...(last ? followPlans(viewer, setup, daysOf(others), { from: addDays(viewer.today, 1) }) : []),
  ]);
  refresh();
  return ok("Workout saved");
}

// --- Body weight ---------------------------------------------------------------------------------

/** Saves today's weight (one per day). */
export async function saveBodyWeight(value: number): Promise<ActionResult> {
  const viewer = await getViewer();
  const profile = await prisma.gymProfile.findUnique({ where: { userId: viewer.id }, select: { units: true } });
  const units = isUnits(profile?.units) ? profile.units : "kg";
  const weight = typeof value === "number" ? toKg(value, units) : NaN;
  if (!(weight >= 25 && weight <= 350)) return fail("Enter your weight as a number, like 70.5.");
  const date = toDbDate(viewer.today);
  await prisma.bodyWeight.upsert({
    where: { userId_date: { userId: viewer.id, date } },
    create: { userId: viewer.id, date, weight },
    update: { weight },
  });
  refresh();
  return ok("Weight saved");
}

export async function deleteBodyWeight(day: string): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return fail("That entry doesn't exist.");
  await prisma.bodyWeight.deleteMany({ where: { userId: viewer.id, date: toDbDate(day) } });
  refresh();
  return ok("Entry removed");
}
