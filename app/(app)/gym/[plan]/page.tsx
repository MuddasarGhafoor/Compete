import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowRight, CalendarCheck, Check, Dumbbell, Moon, Timer } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { StatCard } from "@/components/app/stat-card";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { PlanMenu, StartPlanButton } from "@/components/gym/plan-actions";
import { SafetyNote } from "@/components/gym/safety-note";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getGymPlan } from "@/lib/data/gym";
import { formatDay } from "@/lib/dates";
import { getExercise } from "@/lib/gym/exercises";
import { getLevel, isLevel, levels } from "@/lib/gym/levels";
import { getPlan, planDays, type Workout } from "@/lib/gym/plans";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Workout plan",
};

export default function PlanPage(props: PageProps<"/gym/[plan]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function PlanContent({ params, searchParams }: Pick<PageProps<"/gym/[plan]">, "params" | "searchParams">) {
  const viewer = await getViewer();
  const [{ plan: planId }, { level: levelParam }] = await Promise.all([params, searchParams]);
  const plan = getPlan(planId);
  if (!plan) notFound();
  const { setup, mine } = await getGymPlan(viewer, plan.id);
  if (!setup) redirect("/gym");

  const asked = Number(levelParam);
  const level = mine?.level ?? (isLevel(asked) ? asked : setup.level);
  const days = mine?.days ?? planDays(plan, { ...setup, level });
  const workouts = days.filter((day) => day !== null);
  const average = Math.round(workouts.reduce((sum, day) => sum + day.minutes, 0) / workouts.length);
  const { next = null, nextOn = viewer.today, trainedToday = false, done = new Set<number>() } = mine?.progress ?? {};
  const resting = Boolean(next && nextOn > viewer.today);
  const query = mine || level === setup.level ? "" : `?level=${level}`;

  return (
    <div className="space-y-8">
      <Link href="/gym" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Gym
      </Link>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="h-40 shrink-0 rounded-xl bg-secondary p-3 sm:w-52">
          <ExerciseFigure motion={getExercise(plan.cover[setup.figure])!.motion} figure={setup.figure} />
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{plan.name}</h1>
              <Badge variant="secondary">{getLevel(level).name}</Badge>
            </div>
            <p className="mt-1.5 text-pretty text-muted-foreground">{plan.description}</p>
            {resting && next && (
              <p className="mt-1.5 text-sm">
                {trainedToday ? "Done for today" : "Rest day"}. Day {next.day} is planned for {formatDay(nextOn, { weekday: "long", month: "short", day: "numeric" })}.
              </p>
            )}
            {mine && !next && <p className="mt-1.5 text-sm font-medium text-primary">You finished all 30 days.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!mine && <StartPlanButton planId={plan.id} level={level} label={`Start at ${getLevel(level).name}`} />}
            {next && (
              <Button
                size="lg"
                variant={resting ? "outline" : "default"}
                className="h-10 px-4"
                nativeButton={false}
                render={<Link href={`/gym/${plan.id}/${next.day}`} />}
              >
                {resting ? "Look at" : "Go to"} day {next.day}
                <ArrowRight data-icon="inline-end" />
              </Button>
            )}
            {mine && <PlanMenu planId={plan.id} planName={plan.name} level={level} />}
          </div>
        </div>
      </div>

      {!mine && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Level</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {levels.map(({ number, name, who }) => (
              <Link
                key={number}
                href={`/gym/${plan.id}?level=${number}`}
                scroll={false}
                aria-current={number === level ? "true" : undefined}
                className={cn(
                  "rounded-lg border bg-card px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  number === level ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
                )}
              >
                <span className="font-medium">
                  {number}. {name}
                </span>
                <span className="block text-xs text-pretty text-muted-foreground">{who}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard
          icon={CalendarCheck}
          label="Workouts"
          value={mine ? `${done.size} of ${Math.max(done.size, workouts.length)}` : workouts.length}
          hint={mine ? "Done in this plan" : `And ${30 - workouts.length} rest days`}
          tone="primary"
        />
        <StatCard icon={Timer} label="Length" value={`${average} min`} hint="On average" />
        <StatCard icon={Dumbbell} label="Sets" value={getLevel(level).sets} hint="Of most exercises" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>30 days</CardTitle>
          <CardDescription>Open a day to see its exercises. Missed a day? The plan waits for you.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-10">
            {days.map((workout, index) => (
              <DayTile
                key={index}
                day={index + 1}
                workout={workout}
                href={`/gym/${plan.id}/${index + 1}${query}`}
                done={done.has(index + 1)}
                current={next?.day === index + 1}
              />
            ))}
          </ol>
        </CardContent>
      </Card>

      <SafetyNote />
    </div>
  );
}

function DayTile({
  day,
  workout,
  href,
  done,
  current,
}: {
  day: number;
  workout: Workout | null;
  href: string;
  done: boolean;
  current: boolean;
}) {
  // A finished day stays finished, even if a level change turned it into a rest day.
  if (!workout) {
    return (
      <li className="flex min-h-20 flex-col justify-between rounded-lg border border-dashed p-2.5 text-xs text-muted-foreground">
        <span className="flex items-center justify-between">
          <span className="text-sm font-medium tabular-nums">{day}</span>
          {done ? <Check className="size-3.5 text-primary" /> : <Moon className="size-3.5" />}
        </span>
        {done ? "Done" : "Rest"}
      </li>
    );
  }
  return (
    <li>
      <Link
        href={href}
        aria-label={`Day ${day}: ${workout.title}, about ${workout.minutes} minutes${done ? ", done" : ""}`}
        aria-current={current ? "step" : undefined}
        className={cn(
          "flex h-full min-h-20 flex-col justify-between gap-1 rounded-lg border p-2.5 text-xs transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          done ? "border-primary/30 bg-primary/10" : "hover:bg-muted",
          current && "border-primary ring-1 ring-primary",
        )}
      >
        <span className="flex items-center justify-between">
          <span className="text-sm font-semibold tabular-nums">{day}</span>
          {done && <Check className="size-3.5 text-primary" />}
        </span>
        <span>
          <span className="line-clamp-2 leading-snug">{workout.title}</span>
          <span className="text-muted-foreground">{workout.minutes} min</span>
        </span>
      </Link>
    </li>
  );
}
