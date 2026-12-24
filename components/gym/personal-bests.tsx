"use client";

import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { ExerciseDialog, resultText } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getExercise } from "@/lib/gym/exercises";
import type { ExerciseHistory } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/figure/types";
import { formatWeight, type Units } from "@/lib/gym/units";

const SHOWN = 6;

/** The best set of every exercise, biggest improvement first. Warm-ups and stretches aren't about records. */
export function PersonalBests({ history, figure, units }: { history: ExerciseHistory[]; figure: Figure; units: Units }) {
  const [all, setAll] = useState(false);
  const rows = history
    .flatMap((item) => {
      const exercise = getExercise(item.exercise);
      return exercise && exercise.area !== "stretch" && exercise.area !== "cardio" ? [{ item, exercise }] : [];
    })
    .sort((a, b) => gain(b.item) - gain(a.item));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal bests</CardTitle>
        <CardDescription>Your best set of each exercise</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <EmptyState icon={TrendingUp} title="No results yet" description="Finish a workout and your bests appear here." />
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {rows.slice(0, all ? undefined : SHOWN).map(({ item, exercise }) => (
              <li key={exercise.id}>
                <ExerciseDialog
                  exercise={exercise}
                  figure={figure}
                  history={item}
                  units={units}
                  trigger={
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 rounded-xl border p-2 pr-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  }
                >
                  <span className="block h-12 w-16 shrink-0 rounded-lg bg-secondary p-1">
                    <ExerciseFigure motion={exercise.motion} figure={figure} still />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{exercise.name}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {resultText(exercise, item.best)}
                      {item.heaviest ? ` · ${formatWeight(item.heaviest, units)}` : ""}
                    </span>
                  </span>
                  {item.best > item.first && (
                    <span className="shrink-0 text-sm font-medium text-primary tabular-nums">
                      +{item.best - item.first}
                      <span className="sr-only"> since the first time</span>
                    </span>
                  )}
                </ExerciseDialog>
              </li>
            ))}
          </ul>
        )}
        {rows.length > SHOWN && (
          <Button variant="outline" onClick={() => setAll(!all)}>
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

const gain = (item: ExerciseHistory) => (item.best - item.first) / item.first;
