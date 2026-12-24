import type { SetupPictures } from "@/components/gym/setup-questions";
import { getExercise } from "./exercises";
import { goals, type GoalId } from "./goals";
import type { Motion } from "./figure/types";

/** The moving figures on the setup cards. Used by server pages, so the browser only gets these few. */
export const setupPictures: SetupPictures = {
  person: getExercise("biceps-curl")!.motion,
  goals: Object.fromEntries(goals.map((goal) => [goal.id, getExercise(goal.cover)!.motion])) as Record<GoalId, Motion>,
};
