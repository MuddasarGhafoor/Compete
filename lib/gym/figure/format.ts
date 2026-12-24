import type { Muscle } from "./types";

/** The bones that move the 3D body, in the order used by public/body/*.bin (scripts/build-figures.ts) */
export const BONES = [
  "pelvis", "spine1", "spine2", "spine3", "chest", "neck", "head",
  ...["R", "L"].flatMap((side) =>
    [
      "collar", "arm1", "arm2", "fore1", "fore2", "hand",
      "f11", "f12", "f13", "f21", "f22", "f23", "f31", "f32", "f33", "f41", "f42", "f43", "f51", "f52", "f53",
      "thigh1", "thigh2", "shin", "foot", "toe",
    ].map((bone) => bone + side),
  ),
  "tail",
];

/** The muscle layers, in file order */
export const MUSCLES: Muscle[] = [
  "neck", "shoulders", "chest", "biceps", "triceps", "upper-back", "lower-back", "abs", "waist",
  "glutes", "hips", "quads", "hamstrings", "inner-thighs", "calves",
];

export type BodyHeader = {
  count: number;
  /** Numbers in the triangle list */
  triangles: number;
  /** Height of the soles while standing (hips = 0) */
  floor: number;
  /** Joint positions in the resting pose: x = the body's left, y = up, z = front */
  joints: Record<string, [number, number, number]>;
  /** Points on the outline of the body that can touch the floor */
  probes: number[];
};
