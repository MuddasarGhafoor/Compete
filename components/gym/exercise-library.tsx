"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { ArrowLeft, Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { ExerciseDialog } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { LevelBars } from "@/components/gym/setup-questions";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { plural } from "@/lib/format";
import { areas, exercises, gearChoices, getExercise, type Area, type Exercise } from "@/lib/gym/exercises";
import { getLevel } from "@/lib/gym/levels";
import type { ExerciseHistory } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/rig";
import type { Units } from "@/lib/gym/units";

const covers: Record<Area, string> = {
  chest: "push-up",
  arms: "biceps-curl",
  shoulders: "lateral-raise",
  back: "bird-dog",
  abs: "crunch",
  legs: "squat",
  glutes: "glute-bridge",
  cardio: "jumping-jack",
  stretch: "side-bend",
};
const gearItems = [
  { value: "all", label: "Any equipment" },
  { value: "none", label: "No equipment" },
  ...gearChoices.map((item) => ({ value: item.id as string, label: item.name })),
];

type LibraryProps = {
  /** The opened body part; null shows the nine cards */
  area: Area | null;
  figure: Figure;
  level: number | null;
  gear: string[];
  units: Units;
  history: ExerciseHistory[];
};

export function ExerciseLibrary({ area, figure, level, gear, units, history }: LibraryProps) {
  const [text, setText] = useState("");
  const [equipment, setEquipment] = useState("all");
  const search = useDeferredValue(text).trim().toLowerCase();

  const found = exercises
    .filter(
      (exercise) =>
        (!area || exercise.area === area) &&
        (equipment === "all" || exercise.gear === equipment) &&
        (!search || `${exercise.name} ${exercise.muscles}`.toLowerCase().includes(search)),
    )
    .sort((a, b) => a.level - b.level);
  const suits = (exercise: Exercise) =>
    level === null || (exercise.level <= level && (exercise.gear === "none" || gear.includes(exercise.gear)));
  const forYou = found.filter(suits);
  const others = found.filter((exercise) => !suits(exercise));
  const name = areas.find((item) => item.id === area)?.name;
  const showParts = !area && !search;

  const grid = (list: Exercise[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
      {list.map((exercise) => (
        <ExerciseDialog
          key={exercise.id}
          exercise={exercise}
          figure={figure}
          units={units}
          history={history.find((item) => item.exercise === exercise.id)}
          trigger={
            <button
              type="button"
              className="flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          }
        >
          <span className="block w-full bg-secondary p-2">
            <ExerciseFigure motion={exercise.motion} figure={figure} still className="h-28 sm:h-36" />
          </span>
          <span className="block w-full p-3">
            <span className="block text-sm font-medium">{exercise.name}</span>
            <span className="mt-1 flex items-start gap-2 text-xs text-muted-foreground">
              <LevelBars level={exercise.level} />
              <span className="pt-1">{getLevel(exercise.level).name}</span>
            </span>
          </span>
        </ExerciseDialog>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {area && (
        <div>
          <Link href="/gym/exercises" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />
            All body parts
          </Link>
          <h2 className="mt-3 text-xl font-semibold tracking-tight">{name}</h2>
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={name ? `Search in ${name.toLowerCase()}` : `Search all ${exercises.length} exercises`}
            aria-label="Search exercises"
            className="h-10 pl-9"
          />
        </div>
        {!showParts && (
          <Select items={gearItems} value={equipment} onValueChange={(next) => setEquipment(next ?? "all")}>
            <SelectTrigger aria-label="Equipment" className="w-40 shrink-0 data-[size=default]:h-10 sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {gearItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {showParts ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {areas.map((item) => (
            <Link
              key={item.id}
              href={`/gym/exercises?part=${item.id}`}
              className="overflow-hidden rounded-xl border bg-card transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="block bg-secondary p-3">
                <ExerciseFigure motion={getExercise(covers[item.id])!.motion} figure={figure} still className="h-28 sm:h-40" />
              </span>
              <span className="block p-3 sm:p-4">
                <span className="block font-medium">{item.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {plural(exercises.filter((exercise) => exercise.area === item.id).length, "exercise")}
                </span>
              </span>
            </Link>
          ))}
        </div>
      ) : found.length === 0 ? (
        <EmptyState icon={SearchX} title="Nothing found" description="Try another word or other equipment." />
      ) : (
        <div className="space-y-8" aria-live="polite">
          {forYou.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground">
                {level === null ? plural(forYou.length, "exercise") : `${plural(forYou.length, "exercise")} for your level and equipment`}
              </h3>
              {grid(forYou)}
            </section>
          )}
          {others.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground">{others.length} harder, or with other equipment</h3>
              {grid(others)}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
