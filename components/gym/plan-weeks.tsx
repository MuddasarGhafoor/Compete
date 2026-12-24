import { Check } from "lucide-react";
import { WorkoutButton } from "@/components/gym/workout-panel";
import type { Plan, Workout } from "@/lib/gym/plans";
import { PLAN_WEEKS } from "@/lib/gym/schedule";
import { cn } from "@/lib/utils";

/** A plan's workouts as numbered circles, week by week. Each opens the workout's panel. */
export function PlanWeeks({
  plan,
  workouts,
  next = null,
  done,
  className,
}: {
  plan: Plan;
  workouts: Workout[];
  /** Number of the next workout, for a running plan */
  next?: number | null;
  done?: Set<number>;
  className?: string;
}) {
  return (
    <ol className={cn("grid gap-3", className)}>
      {Array.from({ length: PLAN_WEEKS }, (_, index) => index + 1).map((week) => {
        const list = workouts.filter((workout) => workout.week === week);
        const complete = list.every((workout) => done?.has(workout.number));
        const current = list.some((workout) => workout.number === next);
        return (
          <li key={week} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className={cn("w-14 shrink-0 text-sm text-muted-foreground", (current || complete) && "font-medium text-foreground")}>
              Week {week}
            </span>
            <span className="flex flex-wrap gap-1">
              {list.map((workout) => {
                const isDone = done?.has(workout.number);
                const isNext = workout.number === next;
                const name = `Workout ${workout.number}: ${workout.title}, ${workout.minutes} min${isDone ? ", done" : isNext ? ", next" : ""}`;
                return (
                  <WorkoutButton
                    key={workout.number}
                    plan={plan.id}
                    number={workout.number}
                    aria-label={name}
                    aria-current={isNext ? "step" : undefined}
                    title={name}
                    className={cn(
                      "grid size-10 place-items-center rounded-full border text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      isDone
                        ? "border-primary bg-primary text-primary-foreground hover:bg-primary/85"
                        : isNext
                          ? "border-2 border-primary bg-primary/10 text-foreground hover:bg-primary/20"
                          : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {isDone ? <Check className="size-4" /> : workout.number}
                  </WorkoutButton>
                );
              })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
