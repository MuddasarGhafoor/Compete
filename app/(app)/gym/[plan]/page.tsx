import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { PlanMenu, StartPlanDialog } from "@/components/gym/plan-actions";
import { SafetyNote } from "@/components/gym/safety-note";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getMyGym, otherPlans } from "@/lib/data/gym";
import { describeSchedule, formatDay } from "@/lib/dates";
import { getExercise } from "@/lib/gym/exercises";
import { getLevel } from "@/lib/gym/levels";
import { averageMinutes, getPlan, planWorkouts, type Workout } from "@/lib/gym/plans";
import { PLAN_WEEKS, suggestDays } from "@/lib/gym/schedule";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Workout plan",
};

export default function PlanPage(props: PageProps<"/gym/[plan]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanContent params={props.params} />
    </Suspense>
  );
}

async function PlanContent({ params }: Pick<PageProps<"/gym/[plan]">, "params">) {
  const viewer = await getViewer();
  const plan = getPlan((await params).plan);
  if (!plan) notFound();
  const { setup, plans } = await getMyGym(viewer);
  if (!setup) redirect("/gym");

  const mine = plans.find((item) => item.plan.id === plan.id);
  const others = otherPlans(plans, plan.id);
  const level = mine?.level ?? setup.level;
  const days = mine?.days ?? suggestDays(plan.id, getLevel(level).perWeek, others);
  const workouts = mine?.workouts ?? planWorkouts(plan, { ...setup, level }, days);
  const next = mine?.progress.next ?? null;
  const done = mine?.progress.done ?? new Set<number>();
  const form = { plan: { id: plan.id, name: plan.name }, others, value: { level, days } };

  return (
    <div className="space-y-8">
      <Link href="/gym/plans" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Plans
      </Link>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="h-44 shrink-0 rounded-xl bg-secondary p-3 sm:w-60">
          <ExerciseFigure motion={getExercise(plan.cover[setup.figure])!.motion} figure={setup.figure} />
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{plan.name}</h1>
            <p className="mt-1.5 text-pretty text-muted-foreground">{plan.description}</p>
            <p className="mt-3 text-sm">
              {getLevel(level).name} · {describeSchedule(days)} · about {averageMinutes(workouts)} min a workout
            </p>
            {next && mine && (
              <p className="mt-1 text-sm text-muted-foreground">
                {mine.progress.dueToday
                  ? `Workout ${next.number} is for today.`
                  : `${mine.progress.trainedToday ? "Done for today. " : ""}Workout ${next.number} is on ${formatDay(mine.progress.nextOn, { weekday: "long" })}.`}
              </p>
            )}
            {mine && !next && <p className="mt-1 text-sm font-medium text-primary">You finished this plan.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!mine && <StartPlanDialog {...form} />}
            {mine && !next && <StartPlanDialog {...form} again label="Do it again" />}
            {next && (
              <Link
                href={`/gym/${plan.id}/${next.number}`}
                className={cn(buttonVariants({ size: "lg", variant: mine?.progress.dueToday ? "default" : "outline" }), "h-11 px-5")}
              >
                Go to workout {next.number}
                <ArrowRight data-icon="inline-end" />
              </Link>
            )}
            {mine && <PlanMenu {...form} />}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold">
            {workouts.length} workouts in {PLAN_WEEKS} weeks
          </h2>
          <p className="text-sm text-muted-foreground">Each week asks a little more. Miss a day and the plan waits for you.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: PLAN_WEEKS }, (_, index) => index + 1).map((week) => (
            <Card key={week} size="sm">
              <CardHeader>
                <CardTitle className="text-sm">Week {week}</CardTitle>
              </CardHeader>
              <CardContent className="px-2">
                <ol>
                  {workouts
                    .filter((workout) => workout.week === week)
                    .map((workout) => (
                      <WorkoutRow
                        key={workout.number}
                        workout={workout}
                        href={`/gym/${plan.id}/${workout.number}`}
                        done={done.has(workout.number)}
                        current={next?.number === workout.number}
                      />
                    ))}
                </ol>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <SafetyNote />
    </div>
  );
}

function WorkoutRow({ workout, href, done, current }: { workout: Workout; href: string; done: boolean; current: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "step" : undefined}
        className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-medium tabular-nums",
            done && "border-primary bg-primary text-primary-foreground",
            current && "border-2 border-primary",
          )}
        >
          {done ? <Check className="size-3.5" aria-label="Done" /> : workout.number}
        </span>
        <span className="min-w-0 flex-1 truncate">{workout.title}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{workout.minutes} min</span>
      </Link>
    </li>
  );
}
