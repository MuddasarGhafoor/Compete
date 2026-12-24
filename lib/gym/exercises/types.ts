import type { Figure, Motion, Muscle, Pose, Prop } from "@/lib/gym/figure/types";

export type Area = "chest" | "arms" | "shoulders" | "back" | "abs" | "legs" | "glutes" | "cardio" | "stretch";
/** What an exercise needs besides the floor */
export type Gear = "none" | "chair" | "wall" | "dumbbells" | "bands";
/** 1 = Starter ... 6 = Beast (see lib/gym/levels.ts) */
export type LevelNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type Exercise = {
  id: string;
  name: string;
  area: Area;
  level: LevelNumber;
  gear: Gear;
  /** Counted in times or in seconds */
  unit: "reps" | "seconds";
  /** How many for someone at the exercise's own level, on day 1 */
  amount: number;
  /** Done on one side, then the other */
  eachSide: boolean;
  /** Used only in this figure's plans (everyone can still open it in the library) */
  only?: Figure;
  muscles: string;
  steps: string[];
  motion: Motion;
};

type Extra = {
  sec?: number;
  front?: true;
  /** How far the elbows point outward and the turn of the camera (see Motion in lib/gym/figure/types.ts) */
  flare?: number;
  yaw?: number;
  tilt?: number;
  grip?: Motion["grip"];
  still?: number;
  props?: Prop[];
  sides?: true;
  only?: Figure;
};

/** Which parts of the figure a muscle in the text colors. Words like "Whole body" or "balance" color nothing. */
const parts: [RegExp, Muscle[]][] = [
  [/chest/, ["chest"]],
  [/shoulders/, ["shoulders"]],
  [/back of the arms/, ["triceps"]],
  [/front of the arms/, ["biceps"]],
  [/^arms/, ["biceps", "triceps"]],
  [/upper back/, ["upper-back"]],
  [/lower back/, ["lower-back"]],
  [/^back$/, ["upper-back", "lower-back"]],
  [/core|stomach/, ["abs"]],
  [/waist/, ["waist"]],
  [/glutes|^hips/, ["glutes"]],
  [/hips$/, ["hips"]],
  [/front of the (legs|hips)/, ["quads"]],
  [/back of the legs/, ["hamstrings"]],
  [/^legs/, ["quads", "hamstrings"]],
  [/inner thighs/, ["inner-thighs"]],
  [/calves|ankles/, ["calves"]],
  [/neck/, ["neck"]],
];
const colored = (muscles: string): Muscle[] => {
  const words = muscles.toLowerCase().split(", ");
  return [...new Set(parts.flatMap(([name, list]) => (words.some((word) => name.test(word)) ? list : [])))];
};

/** "12" = 12 times, "30s" = 30 seconds. Steps are separated by "|". */
export function ex(
  id: string,
  name: string,
  area: Area,
  level: LevelNumber,
  gear: Gear,
  amount: string,
  muscles: string,
  steps: string,
  frames: Pose[],
  extra: Extra = {},
): Exercise {
  return {
    id,
    name,
    area,
    level,
    gear,
    unit: amount.endsWith("s") ? "seconds" : "reps",
    amount: parseInt(amount, 10),
    eachSide: extra.sides ?? false,
    ...(extra.only && { only: extra.only }),
    muscles,
    steps: steps.split("|"),
    motion: {
      frames,
      seconds: extra.sec ?? 3,
      ...(extra.front && { view: "front" as const }),
      ...(extra.props && { props: extra.props }),
      ...(extra.flare !== undefined && { flare: extra.flare }),
      ...(extra.yaw !== undefined && { yaw: extra.yaw }),
      ...(extra.tilt !== undefined && { tilt: extra.tilt }),
      ...(extra.grip && { grip: extra.grip }),
      ...(extra.still !== undefined && { still: extra.still }),
      muscles: colored(muscles),
    },
  };
}

/** Changes some values of a pose. */
export const but = (pose: Pose, change: Partial<Pose>): Pose => ({ ...pose, ...change });

// Starting positions used by many exercises.
export const stand = (x: number, change: Partial<Pose> = {}): Pose => ({ h: [x, 80], l: 2, a: [x + 6, 87], f: [x, 150], ...change });
export const front = (change: Partial<Pose> = {}): Pose => ({ h: [100, 80], l: 0, a: [79, 84, 4], b: [121, 84, 4], f: [91, 150], g: [109, 150], ...change });
export const pushUp: Pose = { h: [91, 113], l: 74, c: -4, a: [130, 151, 23], f: [23, 142], t: 72 };
export const pushDown: Pose = { h: [95, 134], l: 86, k: -8, a: [130, 151, 23], f: [24, 143], t: 72 };
export const plank: Pose = { h: [92, 129], l: 86, a: [159, 152, 15], f: [22, 143], t: 72 };
export const allFours: Pose = { h: [80, 114], l: 73, k: -6, a: [120, 151, 17], f: [46, 152], t: 172 };
export const onBack: Pose = { h: [110, 146], l: -90, a: [114, 151, 22], f: [150, 150] };
export const pike: Pose = { h: [86, 82], l: 142, a: [144, 151, 18], f: [50, 148], t: 18 };
export const squatDown = (x: number, change: Partial<Pose> = {}): Pose => ({ h: [x - 26, 113], l: 36, k: -10, a: [x + 40, 80], f: [x, 150], ...change });
/** On the toes with straight legs: the last moment before a jump and the first after it */
export const onToes = (x: number, change: Partial<Pose> = {}): Pose => stand(x, { h: [x + 5, 72.5], f: [x + 6.6, 142.7], t: 48, via: true, ...change });
/** Bend, push off, fly, land. `down` and `top` are the lowest and highest pose, `x` is the place of the feet. */
export const jump = (x: number, down: Pose, top: Pose, arms: Partial<Pose> = {}): Pose[] =>
  [{ ...down, s: 1.5 }, onToes(x, arms), { ...top, air: true }, onToes(x, arms)];
