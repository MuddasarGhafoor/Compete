import { joinWords } from "@/lib/format";
import { areas, exercises, getExercise, type Area, type Exercise, type LevelNumber } from "./exercises";
import { getLevel } from "./levels";
import type { Figure } from "./rig";

/*
 * Builds the 30-day plans. Nothing is stored: the same plan, level, figure and equipment always
 * give the same 30 days. The rules follow common training advice for healthy people:
 *   - the same muscles get at least one day of rest between hard days ("main" and "other" days)
 *   - beginners train 3 days a week, the hardest level 6
 *   - the amount grows about 10% a week
 *   - every workout starts with a warm-up and ends with stretches
 */

export const PLAN_DAYS = 30;

export type PlanId = "full-body" | "chest" | "arms" | "abs" | "back" | "legs" | "glutes" | "stretch";
type Mix = { main: Area[]; other: Area[] };

export type Plan = {
  id: PlanId;
  name: string;
  description: string;
  /** Exercise shown on the plan's card */
  cover: Record<Figure, string>;
  /** Areas per workout, most important first (higher levels use more of the list) */
  mix: Record<Figure, Mix>;
};

const list = (text: string) => text.split(" ") as Area[];

export const plans: Plan[] = [
  {
    id: "full-body",
    name: "Full body",
    description: "Everything, one half of the body at a time. The best place to start.",
    cover: { boy: "push-up", girl: "squat" },
    mix: {
      boy: { main: list("chest back arms abs shoulders chest cardio"), other: list("legs abs glutes cardio legs abs legs") },
      girl: { main: list("glutes legs abs glutes cardio legs glutes"), other: list("back arms abs chest shoulders cardio back") },
    },
  },
  {
    id: "chest",
    name: "Chest",
    description: "Push-ups in every form, from the wall to one arm.",
    cover: { boy: "push-up", girl: "knee-push-up" },
    mix: {
      boy: { main: list("chest chest arms chest shoulders chest chest"), other: list("legs back abs cardio legs back abs") },
      girl: { main: list("chest arms chest shoulders chest arms chest"), other: list("glutes back abs legs cardio back glutes") },
    },
  },
  {
    id: "arms",
    name: "Arms and shoulders",
    description: "The front and back of your arms, and round shoulders.",
    cover: { boy: "chair-dip", girl: "air-press" },
    mix: {
      boy: { main: list("arms shoulders arms chest arms shoulders arms"), other: list("legs abs back cardio legs abs legs") },
      girl: { main: list("arms shoulders arms shoulders arms arms shoulders"), other: list("glutes abs legs back cardio glutes abs") },
    },
  },
  {
    id: "abs",
    name: "Abs",
    description: "Upper and lower stomach, waist and a steady core.",
    cover: { boy: "leg-raise", girl: "bicycle-crunch" },
    mix: {
      boy: { main: list("abs abs abs cardio abs abs abs"), other: list("chest legs back arms legs cardio chest") },
      girl: { main: list("abs abs abs cardio abs abs abs"), other: list("glutes back legs arms glutes cardio legs") },
    },
  },
  {
    id: "back",
    name: "Back and posture",
    description: "For long days of sitting: a stronger back and a straighter stand.",
    cover: { boy: "superman", girl: "bird-dog" },
    mix: {
      boy: { main: list("back back abs back back shoulders back"), other: list("legs chest abs cardio legs arms chest") },
      girl: { main: list("back back glutes back abs back back"), other: list("legs arms abs cardio legs chest arms") },
    },
  },
  {
    id: "legs",
    name: "Legs",
    description: "Squats, lunges and calves for strong, steady legs.",
    cover: { boy: "squat", girl: "forward-lunge" },
    mix: {
      boy: { main: list("legs legs glutes legs cardio legs legs"), other: list("chest back abs arms shoulders abs chest") },
      girl: { main: list("legs glutes legs legs glutes cardio legs"), other: list("back arms abs chest shoulders abs back") },
    },
  },
  {
    id: "glutes",
    name: "Glutes and hips",
    description: "Bridges, kicks and lunges for the muscles you sit on.",
    cover: { boy: "glute-bridge", girl: "glute-bridge" },
    mix: {
      boy: { main: list("glutes glutes legs glutes glutes cardio glutes"), other: list("chest back abs arms abs shoulders chest") },
      girl: { main: list("glutes glutes legs glutes glutes legs glutes"), other: list("back abs arms chest abs shoulders back") },
    },
  },
  {
    id: "stretch",
    name: "Stretch and relax",
    description: "A calm routine for almost every day. No strength needed.",
    cover: { boy: "side-bend", girl: "downward-dog" },
    mix: {
      boy: { main: list("stretch stretch stretch stretch stretch stretch stretch"), other: [] },
      girl: { main: list("stretch stretch stretch stretch stretch stretch stretch"), other: [] },
    },
  },
];

const planOrder: Record<Figure, PlanId[]> = {
  boy: ["full-body", "chest", "abs", "arms", "legs", "back", "glutes", "stretch"],
  girl: ["full-body", "glutes", "abs", "legs", "back", "arms", "chest", "stretch"],
};

export const getPlan = (id: string): Plan | undefined => plans.find((plan) => plan.id === id);
/** All plans, in the order that suits the figure. */
export const plansFor = (figure: Figure): Plan[] => planOrder[figure].map((id) => getPlan(id)!);

export type WorkoutItem = {
  exercise: Exercise;
  part: "warm-up" | "main" | "stretch";
  sets: number;
  /** Times or seconds per set (per side when the exercise is done on each side) */
  amount: number;
  /** Seconds of rest after each set */
  rest: number;
};
export type Workout = { day: number; title: string; items: WorkoutItem[]; minutes: number };
/** What a plan is built from */
export type PlanSetup = { figure: Figure; level: LevelNumber; gear: string[] };

/** One week, repeated: M = the plan's own muscles, o = other muscles, . = rest */
const weeks = ["M.o.M..", "M.o.Mo.", "Mo.Mo..", "Mo.MoM.", "MoM.Mo.", "MoMo.Mo"];

function dayKind(plan: PlanId, level: LevelNumber, day: number): "main" | "other" | "rest" {
  // The last workout is always the plan's own, after a day of rest.
  if (day === PLAN_DAYS) return "main";
  if (day === PLAN_DAYS - 1) return "rest";
  if (plan === "stretch") return day % 7 === 0 ? "rest" : "main";
  return { M: "main", o: "other", ".": "rest" }[weeks[level - 1][(day - 1) % 7]] as "main" | "other" | "rest";
}

/** Used when someone's level and equipment leave nothing for an area. */
const related: Record<Area, Area> = {
  chest: "arms", arms: "chest", shoulders: "arms", back: "glutes", abs: "cardio",
  legs: "glutes", glutes: "legs", cardio: "legs", stretch: "cardio",
};

/** Always the same order for the same text, so plans don't change between visits. */
function shuffle<T>(items: T[], text: string): T[] {
  let seed = 7;
  for (const letter of text) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const other = (seed >>> 8) % (index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

const allowed = (exercise: Exercise, { figure, level, gear }: PlanSetup) =>
  exercise.level <= level &&
  (!exercise.only || exercise.only === figure) &&
  (exercise.gear === "none" || gear.includes(exercise.gear));

/** Exercises close to the person's level; easier ones only join when there are too few. */
function pool(area: Area, setup: PlanSetup, atLeast: number): Exercise[] {
  const usable = exercises.filter((exercise) => exercise.area === area && allowed(exercise, setup));
  let lowest = setup.level - 1;
  while (lowest > 1 && usable.filter((exercise) => exercise.level >= lowest).length < atLeast) lowest--;
  return shuffle(usable.filter((exercise) => exercise.level >= lowest), `${area}${setup.level}${setup.figure}`);
}

const roundTo = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

/** The amount for someone's level and day: more when the exercise is easy for them, +10% a week. */
function amountFor(exercise: Exercise, level: LevelNumber, day: number) {
  const easier = Math.min(1.8, 1 + 0.2 * (level - exercise.level));
  const week = 1 + 0.1 * Math.min(3, Math.floor((day - 1) / 7));
  const amount = exercise.amount * easier * week;
  return exercise.unit === "seconds" ? Math.min(90, roundTo(amount, 5)) : Math.min(40, Math.round(amount));
}

const UPPER: Area[] = ["chest", "arms", "shoulders", "back"];
const warmUps = {
  upper: ["march", "arm-circles", "step-jack", "shadow-boxing"],
  lower: ["march", "hip-circle", "step-jack", "half-squat"],
};
const coolDowns: Record<"upper" | "lower" | "abs", string[]> = {
  upper: ["shoulder-stretch", "childs-pose", "side-bend", "neck-tilt"],
  lower: ["quad-stretch", "hip-flexor-stretch", "seated-fold", "butterfly", "knee-to-chest"],
  abs: ["cobra", "childs-pose", "side-bend", "knee-to-chest"],
};

/** About how long one set takes, in seconds. */
export function setSeconds({ exercise, amount }: Pick<WorkoutItem, "exercise" | "amount">): number {
  const one = exercise.unit === "seconds" ? amount : amount * Math.min(3, Math.max(1.5, exercise.motion.seconds));
  return one * (exercise.eachSide ? 2 : 1);
}

/** All 30 days of a plan; `null` = rest day. */
export function planDays(plan: Plan, setup: PlanSetup): (Workout | null)[] {
  const level = getLevel(setup.level);
  const mix = plan.mix[setup.figure];
  const pools = new Map<Area, Exercise[]>();
  const turn = new Map<Area, number>();

  /** The next exercise of an area that isn't in today's workout yet. */
  const next = (area: Area, today: Set<string>): Exercise | undefined => {
    if (!pools.has(area)) pools.set(area, pool(area, setup, mix.main.filter((item) => item === area).length + 2));
    const choices = pools.get(area)!;
    for (let tries = 0; tries < choices.length; tries++) {
      const count = turn.get(area) ?? 0;
      turn.set(area, count + 1);
      const choice = choices[count % choices.length];
      if (!today.has(choice.id)) return choice;
    }
  };

  let trained = 0;
  return Array.from({ length: PLAN_DAYS }, (_, index) => {
    const day = index + 1;
    const kind = dayKind(plan.id, setup.level, day);
    if (kind === "rest") return null;
    trained++;

    const today = new Set<string>();
    const items: WorkoutItem[] = [];
    const add = (exercise: Exercise | undefined, part: WorkoutItem["part"], sets = 1, rest = 10, amount?: number) => {
      if (!exercise || today.has(exercise.id)) return;
      today.add(exercise.id);
      items.push({ exercise, part, sets, rest, amount: amount ?? amountFor(exercise, setup.level, day) });
    };

    if (plan.id === "stretch") {
      add(getExercise("march"), "warm-up", 1, 10, 40);
      const count = setup.level <= 2 ? 5 : setup.level <= 4 ? 6 : 7;
      for (const area of mix.main.slice(0, count)) add(next(area, today), "main", setup.level >= 4 ? 2 : 1, 10);
    } else {
      const slots = mix[kind].slice(0, level.exercises);
      const half = slots[0] === "abs" ? "abs" : UPPER.includes(slots[0]) ? "upper" : "lower";
      const warm = warmUps[half === "upper" ? "upper" : "lower"];
      const cool = coolDowns[half];
      for (const offset of [0, 1]) {
        const move = getExercise(warm[(trained + offset) % warm.length])!;
        add(move, "warm-up", 1, 10, move.unit === "seconds" ? 30 : 12);
      }
      for (const area of slots) {
        const exercise = next(area, today) ?? next(related[area], today);
        if (exercise) add(exercise, "main", exercise.eachSide ? Math.min(3, level.sets) : level.sets, level.rest);
      }
      for (const offset of [0, 1]) {
        const move = getExercise(cool[(trained + offset) % cool.length])!;
        add(move, "stretch", 1, 10, move.amount);
      }
    }

    const main = [...new Set(items.filter((item) => item.part === "main").map((item) => item.exercise.area))];
    const title = kind === "main" && plan.id !== "full-body" ? plan.name : sentence(main.slice(0, 3));
    const seconds = items.reduce((sum, item) => sum + item.sets * (setSeconds(item) + item.rest), 0);
    return { day, title, items, minutes: Math.max(1, Math.round(seconds / 60)) };
  });
}

function sentence(ids: Area[]) {
  const text = joinWords(ids.map((id) => areas.find((area) => area.id === id)!.name.toLowerCase()));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "12 times", "30 seconds", with "each side" when it's done on both */
export function describeAmount({ exercise, amount }: Pick<WorkoutItem, "exercise" | "amount">): string {
  return `${amount} ${exercise.unit === "seconds" ? "seconds" : "times"}${exercise.eachSide ? " each side" : ""}`;
}

