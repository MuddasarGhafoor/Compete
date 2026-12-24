import type { Area } from "./exercises";

/** The cover pictures: one for each body part, and two that only plans use */
export type BodyPictureId = Area | "full-body" | "arms-shoulders";

type Side = "front" | "back";
/** The parts that can be colored, named as in public/body/*.svg */
type BodyPart =
  | "abs" | "adductors" | "biceps" | "calves" | "chest" | "deltoids" | "forearm" | "gluteal" | "hamstring"
  | "lower-back" | "obliques" | "quadriceps" | "tibialis" | "trapezius" | "triceps" | "upper-back";

/** Which sides of the body a cover picture shows, and which muscles are in color */
export const bodyPictures: Record<BodyPictureId, { sides: Side[]; muscles: BodyPart[] }> = {
  "full-body": {
    sides: ["front", "back"],
    muscles: ["chest", "deltoids", "biceps", "triceps", "abs", "obliques", "quadriceps", "calves", "trapezius", "upper-back", "gluteal", "hamstring"],
  },
  "arms-shoulders": { sides: ["front", "back"], muscles: ["biceps", "triceps", "forearm", "deltoids"] },
  chest: { sides: ["front"], muscles: ["chest"] },
  arms: { sides: ["front", "back"], muscles: ["biceps", "triceps", "forearm"] },
  shoulders: { sides: ["front", "back"], muscles: ["deltoids"] },
  back: { sides: ["back"], muscles: ["trapezius", "upper-back", "lower-back"] },
  abs: { sides: ["front"], muscles: ["abs", "obliques"] },
  legs: { sides: ["front", "back"], muscles: ["quadriceps", "adductors", "calves", "hamstring", "tibialis"] },
  glutes: { sides: ["back"], muscles: ["gluteal"] },
  cardio: { sides: ["front"], muscles: ["quadriceps", "calves"] },
  stretch: { sides: ["front"], muscles: ["obliques", "adductors"] },
};
