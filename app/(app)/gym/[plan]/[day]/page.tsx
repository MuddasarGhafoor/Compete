import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ChevronRight, CircleCheck } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseDialog } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { StartPlanButton } from "@/components/gym/plan-actions";
import { WorkoutPlayer } from "@/components/gym/workout-player";
import { getViewer } from "@/lib/data/core";
import { getGymPlan } from "@/lib/data/gym";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getLevel, isLevel } from "@/lib/gym/levels";
import { describeAmount, getPlan, planDays } from "@/lib/gym/plans";

export const metadata: Metadata = {
  title: "Workout",
};

export default function WorkoutPage(props: PageProps<"/gym/[plan]/[day]">) {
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

async function WorkoutContent({ params, searchParams }: Pick<PageProps<"/gym/[plan]/[day]">, "params" | "searchParams">) {
  const viewer = await getViewer();
  const [{ plan: planId, day: dayParam }, { level: levelParam }] = await Promise.all([params, searchParams]);
  const plan = getPlan(planId);
  const day = /^\d{1,2}$/.test(dayParam) ? Number(dayParam) : 0;
  if (!plan || day < 1 || day > 30) notFound();
  const { setup, mine } = await getGymPlan(viewer, plan.id);
  if (!setup) redirect("/gym");

  const asked = Number(levelParam);
  const level = mine?.level ?? (isLevel(asked) ? asked : setup.level);
  const workout = (mine?.days ?? planDays(plan, { ...setup, level }))[day - 1];
  if (!workout) redirect(`/gym/${plan.id}`);

  const { next = null, nextOn = viewer.today, done = new Set<number>() } = mine?.progress ?? {};
  const isDone = done.has(day);
  const isNext = next?.day === day;
  const early = isNext && nextOn > viewer.today;
  const sets = workout.items.reduce((sum, item) => sum + item.sets, 0);

  return (
    <div className="space-y-8">
      <Link
        href={`/gym/${plan.id}${!mine && level !== setup.level ? `?level=${level}` : ""}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {plan.name}
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Day {day}: {workout.title}
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            {getLevel(level).name} · about {workout.minutes} minutes · {plural(workout.items.length, "exercise")} ·{" "}
            {plural(sets, "set")}
          </p>
          {isDone && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary">
              <CircleCheck className="size-4" />
              You&apos;ve done this workout
            </p>
          )}
          {early && (
            <p className="mt-2 text-sm">
              Planned for {formatDay(nextOn, { weekday: "long" })}. Resting first helps your muscles recover.
            </p>
          )}
        </div>
        <div className="shrink-0">
          {!mine ? (
            <StartPlanButton planId={plan.id} level={level} label="Start this plan" />
          ) : isDone || isNext ? (
            <WorkoutPlayer
              planId={plan.id}
              planName={plan.name}
              planRowId={mine.id}
              day={day}
              title={workout.title}
              items={workout.items}
              figure={setup.figure}
              today={viewer.today}
              label={isDone ? "Do it again" : early ? "Start anyway" : "Start workout"}
            />
          ) : (
            next && (
              <p className="text-sm text-muted-foreground">
                Opens after{" "}
                <Link href={`/gym/${plan.id}/${next.day}`} className="font-medium text-foreground underline-offset-4 hover:underline">
                  day {next.day}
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
                    trigger={
                      <button
                        type="button"
                        className="flex w-full items-center gap-4 rounded-xl border bg-card p-2.5 pr-4 text-left transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                      />
                    }
                  >
                    <span className="block h-16 w-20 shrink-0 rounded-lg bg-secondary p-1">
                      <ExerciseFigure motion={item.exercise.motion} figure={setup.figure} />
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
