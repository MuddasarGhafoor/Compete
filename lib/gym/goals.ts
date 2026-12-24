import type { PlanId } from "./schedule";
import type { Figure } from "./figure/types";

export type GoalId = "strong" | "fit" | "core" | "relax";

export type Goal = {
  id: GoalId;
  name: string;
  hint: string;
  /** Exercise shown on the goal's card */
  cover: string;
  /** Suggested plans, best first */
  plans: Record<Figure, PlanId[]>;
};

export const goals: Goal[] = [
  {
    id: "strong",
    name: "Build muscle",
    hint: "Get stronger from head to toe",
    cover: "push-up",
    plans: { boy: ["full-body", "chest", "arms"], girl: ["full-body", "glutes", "legs"] },
  },
  {
    id: "fit",
    name: "Get fit, lose weight",
    hint: "Move more and build stamina",
    cover: "jumping-jack",
    plans: { boy: ["full-body", "legs", "abs"], girl: ["full-body", "legs", "abs"] },
  },
  {
    id: "core",
    name: "Strong stomach and back",
    hint: "A firm core and a straight back",
    cover: "crunch",
    plans: { boy: ["abs", "back", "full-body"], girl: ["abs", "back", "full-body"] },
  },
  {
    id: "relax",
    name: "Move easily",
    hint: "Stretch, relax and feel less stiff",
    cover: "side-bend",
    plans: { boy: ["stretch", "back"], girl: ["stretch", "back"] },
  },
];

export const getGoal = (id: string): Goal => goals.find((goal) => goal.id === id) ?? goals[1];
