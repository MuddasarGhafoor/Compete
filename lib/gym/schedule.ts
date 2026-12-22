import { WEEKDAY_LONG } from "@/lib/dates";
import { joinWords } from "@/lib/format";
import type { Area } from "./exercises/types";

/* Which weekdays a plan uses, and advice about resting. Small on purpose: the browser uses it too. */

export type PlanId = "full-body" | "chest" | "arms" | "abs" | "back" | "legs" | "glutes" | "stretch";

export const PLAN_WEEKS = 4;
/** More plans than this at the same time leave no room for rest. */
export const MAX_PLANS = 4;

/** The muscles that need a day off after a plan's workout. Stretching needs none. */
const focus: Record<PlanId, Area[]> = {
  "full-body": ["chest", "arms", "shoulders", "back", "legs", "glutes"],
  chest: ["chest", "arms", "shoulders"],
  arms: ["arms", "shoulders", "chest"],
  abs: ["abs"],
  back: ["back"],
  legs: ["legs", "glutes"],
  glutes: ["glutes", "legs"],
  stretch: [],
};

/** Sorted weekdays without repeats or nonsense. */
export const cleanDays = (days: unknown): number[] =>
  Array.isArray(days)
    ? [...new Set(days)].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6).sort((a, b) => a - b)
    : [];

/** For each chosen weekday: the plan's own muscles ("main"), or others when yesterday was a main day. */
export function dayKinds(plan: PlanId, days: number[]): ("main" | "other")[] {
  const kinds: ("main" | "other")[] = [];
  days.forEach((day, index) => {
    const afterMain = index > 0 && days[index - 1] === day - 1 && kinds[index - 1] === "main";
    kinds.push(afterMain && plan !== "stretch" ? "other" : "main");
  });
  // Sunday comes right before Monday.
  const last = days.length - 1;
  if (plan !== "stretch" && last > 0 && days[0] === 0 && days[last] === 6 && kinds[last] === "main") kinds[last] = "other";
  return kinds;
}

export type OtherPlan = { id: PlanId; name: string; days: number[] };

const nextTo = (a: number, b: number) => a === b || Math.abs(a - b) === 1 || Math.abs(a - b) === 6;
const shares = (a: PlanId, b: PlanId) => focus[a].some((area) => focus[b].includes(area));
const mainDays = (plan: PlanId, days: number[]) => days.filter((_, index) => dayKinds(plan, days)[index] === "main");

/** Friendly advice about the chosen weekdays. Nothing here is forbidden. */
export function restNotes(plan: { id: PlanId; name: string }, days: number[], others: OtherPlan[]): string[] {
  const notes: string[] = [];
  const names = (list: number[]) => joinWords(list.map((day) => WEEKDAY_LONG[day]));

  const double = days.filter((day) => others.some((other) => other.days.includes(day)));
  if (double.length > 0) notes.push(`You'll have more than one workout on ${names(double)}.`);

  for (const other of others) {
    if (!shares(plan.id, other.id)) continue;
    const theirs = mainDays(other.id, other.days);
    if (mainDays(plan.id, days).some((day) => theirs.some((item) => nextTo(item, day)))) {
      notes.push(`${plan.name} and ${other.name} work some of the same muscles. Leave a day between them if you can.`);
    }
  }

  const all = new Set([...days, ...others.flatMap((other) => other.days)]);
  if (all.size === 7 && plan.id !== "stretch") notes.push("There's no rest day in this week. One day off helps you get stronger.");
  return notes;
}

/** The best weekdays for a new plan: spread out, and away from the person's other plans. */
export function suggestDays(plan: PlanId, count: number, others: OtherPlan[]): number[] {
  const cost = (days: number[]) => {
    let sum = 0;
    for (let day = 0; day < 7; day++) {
      if (days.includes(day) && days.includes((day + 1) % 7)) sum += 3;
    }
    for (const other of others) {
      for (const day of days) {
        if (other.days.includes(day)) sum += 4;
        else if (shares(plan, other.id) && other.days.some((item) => nextTo(item, day))) sum += 2;
      }
    }
    if (new Set([...days, ...others.flatMap((other) => other.days)]).size === 7) sum += 5;
    return sum;
  };
  let best: number[] = [];
  let lowest = Infinity;
  for (let mask = 1; mask < 128; mask++) {
    // Monday is the highest bit, so equal choices prefer the start of the week.
    const days = [0, 1, 2, 3, 4, 5, 6].filter((day) => mask & (64 >> day));
    if (days.length !== count) continue;
    const value = cost(days);
    if (value <= lowest) {
      best = days;
      lowest = value;
    }
  }
  return best;
}
