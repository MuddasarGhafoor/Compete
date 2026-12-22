import type { LevelNumber } from "./exercises/types";

export type Level = {
  number: LevelNumber;
  name: string;
  /** Who it's for */
  who: string;
  sets: number;
  /** Seconds of rest between sets */
  rest: number;
  /** Main exercises per workout */
  exercises: number;
  /** Suggested workouts a week */
  perWeek: number;
};

export const levels: Level[] = [
  { number: 1, name: "Starter", who: "You've never exercised, or it's been a long time", sets: 2, rest: 40, exercises: 4, perWeek: 3 },
  { number: 2, name: "Easy", who: "You can do a few push-ups on your knees", sets: 2, rest: 40, exercises: 5, perWeek: 3 },
  { number: 3, name: "Steady", who: "You can do 5 to 10 full push-ups", sets: 3, rest: 35, exercises: 5, perWeek: 4 },
  { number: 4, name: "Strong", who: "You can do 15 or more push-ups", sets: 3, rest: 30, exercises: 6, perWeek: 4 },
  { number: 5, name: "Hard", who: "You train several days a week", sets: 4, rest: 30, exercises: 6, perWeek: 5 },
  { number: 6, name: "Beast", who: "You can do one-leg squats or clap push-ups", sets: 4, rest: 25, exercises: 7, perWeek: 6 },
];

export const isLevel = (value: unknown): value is LevelNumber =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 6;
export const getLevel = (number: number): Level => levels[number - 1] ?? levels[0];

/** The short fitness check: each answer points to a level. */
export const fitnessCheck: { id: string; question: string; answers: { label: string; level: LevelNumber }[] }[] = [
  {
    id: "push-ups",
    question: "How many push-ups can you do in a row?",
    answers: [
      { label: "None yet", level: 1 },
      { label: "A few on my knees", level: 2 },
      { label: "5 to 10", level: 3 },
      { label: "15 or more", level: 4 },
      { label: "30 or more", level: 6 },
    ],
  },
  {
    id: "squats",
    question: "How many squats can you do in a row?",
    answers: [
      { label: "Fewer than 10", level: 1 },
      { label: "10 to 20", level: 2 },
      { label: "20 to 40", level: 3 },
      { label: "More than 40", level: 5 },
      { label: "I can do one-leg squats", level: 6 },
    ],
  },
  {
    id: "often",
    question: "How often did you exercise in the last month?",
    answers: [
      { label: "Not at all", level: 1 },
      { label: "About once a week", level: 2 },
      { label: "2 or 3 times a week", level: 4 },
      { label: "4 times a week or more", level: 6 },
    ],
  },
];

/** Careful on purpose: strength decides, but never more than one level above the usual training. */
export function suggestLevel(answers: LevelNumber[]): LevelNumber {
  const [pushUps, squats, often] = answers;
  const strength = Math.floor((pushUps + squats) / 2);
  return Math.max(1, Math.min(strength, often + 1, 6)) as LevelNumber;
}
