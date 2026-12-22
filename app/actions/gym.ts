"use server";

import { refresh } from "next/cache";
import { getViewer } from "@/lib/data/core";
import { getGymPlan } from "@/lib/data/gym";
import { toDbDate } from "@/lib/dates";
import { gearChoices } from "@/lib/gym/exercises";
import { getLevel, isLevel } from "@/lib/gym/levels";
import { getPlan, type PlanSetup } from "@/lib/gym/plans";
import { prisma } from "@/lib/prisma";
import { fail, ok, type ActionResult } from "@/lib/validation";

export async function saveGymSetup(input: PlanSetup): Promise<ActionResult> {
  const viewer = await getViewer();
  const { figure, level } = input;
  if (figure !== "boy" && figure !== "girl") return fail("Pick a boy or a girl.");
  if (!isLevel(level)) return fail("Pick a level.");
  const gear = gearChoices.map((item) => item.id).filter((id) => Array.isArray(input.gear) && input.gear.includes(id));
  const data = { figure, level, gear };
  await prisma.gymProfile.upsert({ where: { userId: viewer.id }, create: { userId: viewer.id, ...data }, update: data });
  refresh();
  return ok("Gym setup saved");
}

/** Starts a plan, or starts it again from day 1. Finished workouts always stay in the history. */
export async function startGymPlan(planId: string, level: number): Promise<ActionResult> {
  const viewer = await getViewer();
  const plan = getPlan(planId);
  if (!plan || !isLevel(level)) return fail("That plan doesn't exist.");
  await prisma.$transaction([
    prisma.gymPlan.deleteMany({ where: { userId: viewer.id, plan: plan.id } }),
    prisma.gymPlan.create({ data: { userId: viewer.id, plan: plan.id, level } }),
  ]);
  refresh();
  return ok(`${plan.name} started`);
}

export async function changeGymPlanLevel(planId: string, level: number): Promise<ActionResult> {
  const viewer = await getViewer();
  if (!isLevel(level)) return fail("Pick a level.");
  const { count } = await prisma.gymPlan.updateMany({ where: { userId: viewer.id, plan: String(planId) }, data: { level } });
  if (count === 0) return fail("You're not doing this plan.");
  refresh();
  return ok(`Level changed to ${getLevel(level).name}`);
}

export async function leaveGymPlan(planId: string): Promise<ActionResult> {
  const viewer = await getViewer();
  await prisma.gymPlan.deleteMany({ where: { userId: viewer.id, plan: String(planId) } });
  refresh();
  return ok("You left the plan");
}

export type FinishedWorkout = { id: string; plan: string; day: number; seconds: number; exercises: number };

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

/** Saves a finished workout. `id` comes from the browser, so trying again never counts twice. */
export async function finishWorkout(input: FinishedWorkout): Promise<ActionResult> {
  const viewer = await getViewer();
  const { id, day, seconds, exercises } = input;
  if (typeof id !== "string" || !UUID.test(id) || ![day, seconds, exercises].every(Number.isInteger)) {
    return fail("This workout couldn't be saved.");
  }
  const { mine } = await getGymPlan(viewer, String(input.plan));
  if (!mine) return fail("You're not doing this plan anymore.");
  const workout = mine.days[day - 1];
  if (!workout) return fail("That's a rest day.");
  const { done, next } = mine.progress;
  if (!done.has(day) && day !== next?.day) return fail("Finish the earlier days first.");
  if (exercises < 1) return fail("Do at least one exercise to finish the workout.");

  // Someone may leave the page open for hours; that isn't training time.
  const longest = Math.max(20, workout.minutes * 2) * 60;
  await prisma.gymWorkout.createMany({
    data: {
      id,
      userId: viewer.id,
      gymPlanId: mine.id,
      plan: mine.plan.id,
      level: mine.level,
      day,
      date: toDbDate(viewer.today),
      seconds: Math.min(longest, Math.max(1, seconds)),
      exercises: Math.min(exercises, workout.items.length),
    },
    skipDuplicates: true,
  });
  refresh();
  return ok("Workout saved");
}
