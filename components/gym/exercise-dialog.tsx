"use client";

import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Exercise } from "@/lib/gym/exercises/types";
import { getLevel } from "@/lib/gym/levels";
import type { Figure } from "@/lib/gym/rig";

const gearNames = { none: "No equipment", chair: "Chair", wall: "Wall", dumbbells: "Dumbbells", bands: "Resistance band" };

/** An exercise's figure, muscles and steps. `trigger` is the button that opens it. */
export function ExerciseDialog({
  exercise,
  figure,
  trigger,
  children,
}: {
  exercise: Exercise;
  figure: Figure;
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
          <ExerciseSteps steps={exercise.steps} />
        </div>
      </DialogContent>
    </Dialog>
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
