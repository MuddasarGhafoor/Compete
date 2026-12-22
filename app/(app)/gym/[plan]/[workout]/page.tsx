import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ChevronRight, CircleCheck } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseDialog } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { StartPlanDialog } from "@/components/gym/plan-actions";
import { WorkoutPlayer } from "@/components/gym/workout-player";
import { getViewer } from "@/lib/data/core";
import { getExerciseHistory, getMyGym, otherPlans } from "@/lib/data/gym";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getLevel } from "@/lib/gym/levels";
import { describeAmount, getPlan, planWorkouts } from "@/lib/gym/plans";
import { suggestDays } from "@/lib/gym/schedule";

export const metadata: Metadata = {
  title: "Workout",
};

export default function WorkoutPage(props: PageProps<"/gym/[plan]/[workout]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkoutContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const parts = [
  { id: "warm-up", name: "Warm-up" },
  { id: "main", name: "Workout" },
  { id: "stretch", name: "Stretch" },
] as const;

async function WorkoutContent({ params, searchParams }: Pick<PageProps<"/gym/[plan]/[workout]">, "params" | "searchParams">) {
  const viewer = await getViewer();
  const [{ plan: planId, workout: param }, { start }] = await Promise.all([params, searchParams]);
  const plan = getPlan(planId);
  const number = /^\d{1,2}$/.test(param) ? Number(param) : 0;
  if (!plan || number < 1) notFound();
  const [{ setup, plans }, history] = await Promise.all([getMyGym(viewer), getExerciseHistory(viewer.id)]);
  if (!setup) redirect("/gym");

  const mine = plans.find((item) => item.plan.id === plan.id);
  const others = otherPlans(plans, plan.id);
  const level = mine?.level ?? setup.level;
  const days = mine?.days ?? suggestDays(plan.id, getLevel(level).perWeek, others);
  const workouts = mine?.workouts ?? planWorkouts(plan, { ...setup, level }, days);
  const workout = workouts[number - 1];
  if (!workout) notFound();

  const next = mine?.progress.next ?? null;
  const isDone = mine?.progress.done.has(number) ?? false;
  const isNext = next?.number === number;
  const early = isNext && !mine?.progress.dueToday;
  const past = new Map(history.map((item) => [item.exercise, item]));

  return (
    <div className="space-y-8">
      <Link
        href={`/gym/${plan.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {plan.name}
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">
            Workout {number} of {workouts.length}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{workout.title}</h1>
          <p className="mt-1.5 text-muted-foreground">
            {getLevel(level).name} · about {workout.minutes} minutes · {plural(workout.items.length, "exercise")}
          </p>
          {isDone && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary">
              <CircleCheck className="size-4" />
              You&apos;ve done this workout
            </p>
          )}
          {early && mine && (
            <p className="mt-2 text-sm">
              Planned for {formatDay(mine.progress.nextOn, { weekday: "long" })}. You can do it earlier, but rest helps your muscles.
            </p>
          )}
        </div>
        <div className="shrink-0">
          {!mine ? (
            <StartPlanDialog plan={{ id: plan.id, name: plan.name }} others={others} value={{ level, days }} />
          ) : isDone || isNext ? (
            <WorkoutPlayer
              planId={plan.id}
              planName={plan.name}
              planRowId={mine.id}
              number={number}
              total={workouts.length}
              title={workout.title}
              items={workout.items}
              figure={setup.figure}
              today={viewer.today}
              units={setup.units}
              history={workout.items.flatMap((item) => past.get(item.exercise.id) ?? [])}
              autoStart={start === "1" && isNext}
              label={isDone ? "Do it again" : early ? "Start anyway" : "Start workout"}
            />
          ) : (
            next && (
              <p className="text-sm text-muted-foreground">
                Opens after{" "}
                <Link href={`/gym/${plan.id}/${next.number}`} className="font-medium text-foreground underline underline-offset-4">
                  workout {next.number}
                </Link>
              </p>
            )
          )}
        </div>
      </div>

      {parts.map(({ id, name }) => {
        const items = workout.items.filter((item) => item.part === id);
        if (items.length === 0) return null;
        return (
          <section key={id} className="space-y-3">
            <h2 className="text-base font-semibold">{name}</h2>
            <ul className="grid gap-3 lg:grid-cols-2">
              {items.map((item) => (
                <li key={item.exercise.id}>
                  <ExerciseDialog
                    exercise={item.exercise}
                    figure={setup.figure}
                    history={past.get(item.exercise.id)}
                    units={setup.units}
                    trigger={
                      <button
                        type="button"
                        className="flex w-full items-center gap-4 rounded-xl border bg-card p-2.5 pr-4 text-left transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                      />
                    }
                  >
                    <span className="block h-16 w-20 shrink-0 rounded-lg bg-secondary p-1">
                      <ExerciseFigure motion={item.exercise.motion} figure={setup.figure} still />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{item.exercise.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {item.sets > 1 && `${item.sets} sets · `}
                        {describeAmount(item)}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </ExerciseDialog>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
