"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Button } from "@/components/ui/button";
import type { LevelNumber } from "@/lib/gym/exercises/types";
import { goals, type GoalId } from "@/lib/gym/goals";
import { fitnessCheck, getLevel, levels, suggestLevel } from "@/lib/gym/levels";
import type { Figure, Motion } from "@/lib/gym/figure/types";
import { cn } from "@/lib/utils";

/* One component per setup question. The first visit asks them one by one; Gym settings opens just one. */

const option =
  "rounded-xl border bg-card text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const picked = "border-primary bg-primary/10 ring-1 ring-primary";

/** Pictures for the cards; picked on the server so the browser doesn't load every exercise. */
export type SetupPictures = { person: Motion; goals: Record<GoalId, Motion> };

export function FigureQuestion({
  value,
  onPick,
  pictures,
}: {
  value: Figure | null;
  onPick: (figure: Figure) => void;
  pictures: SetupPictures;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      {(["boy", "girl"] as const).map((figure) => (
        <button
          key={figure}
          type="button"
          aria-pressed={value === figure}
          onClick={() => onPick(figure)}
          className={cn(option, "overflow-hidden text-center", value === figure ? picked : "hover:bg-muted")}
        >
          <span className="block bg-secondary p-3">
            <ExerciseFigure motion={pictures.person} figure={figure} className="h-36 sm:h-44" />
          </span>
          <span className="block p-3 font-medium">{figure === "boy" ? "Boy" : "Girl"}</span>
        </button>
      ))}
    </div>
  );
}

export function GoalQuestion({
  value,
  onPick,
  figure,
  pictures,
}: {
  value: GoalId | null;
  onPick: (goal: GoalId) => void;
  figure: Figure;
  pictures: SetupPictures;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {goals.map(({ id, name, hint }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onPick(id)}
          className={cn(option, "flex items-center gap-3 p-2.5 pr-4", value === id ? picked : "hover:bg-muted")}
        >
          <span className="block h-16 w-20 shrink-0 rounded-lg bg-secondary p-1">
            <ExerciseFigure motion={pictures.goals[id]} figure={figure} still />
          </span>
          <span className="min-w-0">
            <span className="block font-medium">{name}</span>
            <span className="block text-sm text-pretty text-muted-foreground">{hint}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

const gearList = [
  { id: "chair", name: "A chair", hint: "Steady, it mustn't slide" },
  { id: "wall", name: "A free wall", hint: "About one meter wide" },
  { id: "dumbbells", name: "Dumbbells", hint: "Or two full water bottles" },
  { id: "bands", name: "Resistance bands", hint: "Any strength" },
];

export function GearQuestion({ value, onChange }: { value: string[]; onChange: (gear: string[]) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {gearList.map(({ id, name, hint }) => {
        const has = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            role="checkbox"
            aria-checked={has}
            onClick={() => onChange(has ? value.filter((item) => item !== id) : [...value, id])}
            className={cn(option, "flex items-center gap-3 p-4", has ? picked : "hover:bg-muted")}
          >
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded border",
                has && "border-primary bg-primary text-primary-foreground",
              )}
            >
              {has && <Check className="size-3.5" />}
            </span>
            <span>
              <span className="block font-medium">{name}</span>
              <span className="block text-sm text-muted-foreground">{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The six levels, or three quick questions that pick one. */
export function LevelQuestion({ value, onPick }: { value: LevelNumber | null; onPick: (level: LevelNumber) => void }) {
  const [answers, setAnswers] = useState<LevelNumber[] | null>(null);

  if (answers && answers.length < fitnessCheck.length) {
    const { question, answers: choices } = fitnessCheck[answers.length];
    return (
      <div className="space-y-4">
        <p className="font-medium">
          <span className="mr-2 text-sm font-normal text-muted-foreground tabular-nums">
            {answers.length + 1} of {fitnessCheck.length}
          </span>
          {question}
        </p>
        <div className="grid gap-2">
          {choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              onClick={() => setAnswers([...answers, choice.level])}
              className={cn(option, "px-4 py-3 text-sm font-medium hover:bg-muted")}
            >
              {choice.label}
            </button>
          ))}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setAnswers(null)}>
          Show the levels instead
        </Button>
      </div>
    );
  }

  const suggested = answers ? suggestLevel(answers) : null;
  return (
    <div className="space-y-4">
      {suggested ? (
        <p className="text-sm" aria-live="polite">
          We suggest <span className="font-semibold text-primary">{getLevel(suggested).name}</span>. Tap it, or pick another one.
        </p>
      ) : (
        <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => setAnswers([])}>
          Not sure? Answer 3 quick questions
        </Button>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {levels.map(({ number, name, who }) => (
          <button
            key={number}
            type="button"
            aria-pressed={value === number}
            onClick={() => onPick(number)}
            className={cn(
              option,
              "flex items-start gap-3 px-4 py-3",
              value === number ? picked : "hover:bg-muted",
              suggested === number && value !== number && "border-primary border-dashed",
            )}
          >
            <LevelBars level={number} />
            <span>
              <span className="block font-medium">{name}</span>
              <span className="block text-sm text-pretty text-muted-foreground">{who}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Six small bars, filled up to the level. */
export function LevelBars({ level }: { level: number }) {
  return (
    <span className="mt-1.5 flex h-3.5 shrink-0 items-end gap-0.5" aria-hidden>
      {levels.map(({ number }) => (
        <span
          key={number}
          className={cn("w-1 rounded-full", number <= level ? "bg-primary" : "bg-foreground/15")}
          style={{ height: `${25 + number * 12.5}%` }}
        />
      ))}
    </span>
  );
}
