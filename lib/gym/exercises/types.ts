import type { Figure, Motion, Pose, Prop } from "@/lib/gym/rig";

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
  tall?: true;
  flat?: true;
  props?: Prop[];
  sides?: true;
  only?: Figure;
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
      ...(extra.tall && { tall: true }),
      ...(extra.flat && { flatArms: true }),
    },
  };
}

/** Changes some values of a pose. */
export const but = (pose: Pose, change: Partial<Pose>): Pose => ({ ...pose, ...change });

// Starting positions used by many exercises.
export const stand = (x: number, change: Partial<Pose> = {}): Pose => ({ h: [x, 80], l: 2, a: [x + 8, 82], f: [x, 150], ...change });
export const front = (change: Partial<Pose> = {}): Pose => ({ h: [100, 80], l: 0, a: [79, 82], b: [121, 82], f: [91, 150], g: [109, 150], ...change });
export const pushUp: Pose = { h: [91, 113], l: 74, a: [136, 151], f: [22, 139], t: 70 };
export const pushDown: Pose = { h: [92, 133], l: 84, a: [136, 151], f: [22, 143], t: 70 };
export const plank: Pose = { h: [92, 129], l: 86, a: [162, 152], f: [22, 143], t: 70 };
export const allFours: Pose = { h: [80, 114], l: 75, a: [124, 151], f: [46, 151], t: 170 };
export const onBack: Pose = { h: [110, 144], l: -90, a: [114, 149], f: [150, 150] };
export const pike: Pose = { h: [84, 82], l: 142, a: [146, 151], f: [50, 146], t: 30 };
export const squatDown = (x: number, change: Partial<Pose> = {}): Pose => ({ h: [x - 26, 113], l: 36, k: -10, a: [x + 40, 80], f: [x, 150], ...change });
