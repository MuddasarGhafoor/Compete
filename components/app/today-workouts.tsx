import Link from "next/link";
import { Dumbbell, Play } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { MyPlan } from "@/lib/data/gym";
import { cn } from "@/lib/utils";

/** The gym workouts planned for today, above the habits. Finishing one ticks off the Workout habit. */
export function TodayWorkouts({ plans }: { plans: MyPlan[] }) {
  const due = plans.flatMap(({ plan, progress }) => (progress.dueToday && progress.next ? [{ plan, next: progress.next }] : []));
  if (due.length === 0) return null;
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {due.map(({ plan, next }) => (
        <li key={plan.id} className="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Dumbbell className="size-4.5" />
          </span>
          <Link href={`/gym/${plan.id}/${next.number}`} className="min-w-0 flex-1">
            <span className="block truncate font-medium">{plan.name}</span>
            <span className="block truncate text-sm text-muted-foreground">
              {next.title}, about {next.minutes} min
            </span>
          </Link>
          <Link href={`/gym/${plan.id}/${next.number}?start=1`} className={cn(buttonVariants({ size: "lg" }), "h-10 shrink-0 px-4")}>
            <Play data-icon="inline-start" />
            Start
          </Link>
        </li>
      ))}
    </ul>
  );
}
