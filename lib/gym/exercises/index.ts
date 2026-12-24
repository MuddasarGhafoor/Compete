import { abs, stretches } from "./core";
import { cardio, glutes, legs } from "./lower";
import type { Area, Exercise, Gear } from "./types";
import { arms, back, chest, shoulders } from "./upper";

export type { Area, Exercise, Gear, LevelNumber } from "./types";

/** Every exercise in the gym. The figures are drawn by lib/gym/figure from each one's `motion`. */
export const exercises: Exercise[] = [
  ...chest, ...arms, ...shoulders, ...back, ...abs, ...legs, ...glutes, ...cardio, ...stretches,
];

const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
export const getExercise = (id: string): Exercise | undefined => byId.get(id);

export const areas: { id: Area; name: string }[] = [
  { id: "chest", name: "Chest" },
  { id: "arms", name: "Arms" },
  { id: "shoulders", name: "Shoulders" },
  { id: "back", name: "Back" },
  { id: "abs", name: "Abs" },
  { id: "legs", name: "Legs" },
  { id: "glutes", name: "Glutes" },
  { id: "cardio", name: "Cardio" },
  { id: "stretch", name: "Stretches" },
];

/** What people can say they have at home. "None" is always available. */
export const gearChoices: { id: Exclude<Gear, "none">; name: string }[] = [
  { id: "chair", name: "Chair" },
  { id: "wall", name: "Wall" },
  { id: "dumbbells", name: "Dumbbells" },
  { id: "bands", name: "Resistance bands" },
];
