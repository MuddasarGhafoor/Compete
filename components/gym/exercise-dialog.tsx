"use client";

import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Exercise } from "@/lib/gym/exercises/types";
import { getLevel } from "@/lib/gym/levels";
import type { ExerciseHistory } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/figure/types";
import { formatWeight, type Units } from "@/lib/gym/units";
import { plural } from "@/lib/format";

const gearNames = { none: "No equipment", chair: "Chair", wall: "Wall", dumbbells: "Dumbbells", bands: "Resistance band" };

/** An exercise's figure, muscles and steps. `trigger` is the button that opens it. */
export function ExerciseDialog({
  exercise,
  figure,
  history,
  units = "kg",
  trigger,
  children,
}: {
  exercise: Exercise;
  figure: Figure;
  /** What the person has done of it so far */
  history?: ExerciseHistory;
  units?: Units;
  trigger: React.ReactElement;
  children: React.ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        <div className="bg-secondary px-6 pt-6 pb-3">
          <ExerciseFigure motion={exercise.motion} figure={figure} className="mx-auto h-52 sm:h-60" />
        </div>
        <div className="space-y-4 p-6">
          <div className="space-y-1.5">
            <DialogTitle className="text-lg">{exercise.name}</DialogTitle>
            <DialogDescription>{exercise.muscles}</DialogDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{getLevel(exercise.level).name}</Badge>
            <Badge variant="secondary">{gearNames[exercise.gear]}</Badge>
            {exercise.eachSide && <Badge variant="secondary">Each side</Badge>}
          </div>
          {history && <HistoryTiles exercise={exercise} history={history} units={units} />}
          <ExerciseSteps steps={exercise.steps} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** "12 times" or "40 seconds" */
export const resultText = (exercise: Pick<Exercise, "unit">, value: number) =>
  exercise.unit === "seconds" ? plural(value, "second") : plural(value, "time");

function HistoryTiles({ exercise, history, units }: { exercise: Exercise; history: ExerciseHistory; units: Units }) {
  const tiles = [
    { label: "Your best", value: resultText(exercise, history.best) },
    history.times > 1
      ? { label: "First time", value: resultText(exercise, history.first) }
      : { label: "Done in", value: plural(history.times, "workout") },
    ...(history.heaviest ? [{ label: "Heaviest", value: formatWeight(history.heaviest, units) }] : []),
  ];
  return (
    <dl className="flex gap-2">
      {tiles.map((tile) => (
        <div key={tile.label} className="flex-1 rounded-lg bg-secondary px-3 py-2">
          <dt className="text-xs text-muted-foreground">{tile.label}</dt>
          <dd className="text-sm font-semibold tabular-nums">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ExerciseSteps({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((step, index) => (
        <li key={step} className="flex gap-3 text-sm">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-medium text-primary tabular-nums">
            {index + 1}
          </span>
          <span className="text-pretty">{step}</span>
        </li>
      ))}
    </ol>
  );
}
