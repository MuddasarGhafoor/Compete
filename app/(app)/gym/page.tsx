import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Dumbbell, Flame, LibraryBig, Timer } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { PageSkeleton } from "@/components/app/require-session";
import { StatCard } from "@/components/app/stat-card";
import { GymChart } from "@/components/charts/gym-chart";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { GymSetupDialog, GymSetupForm } from "@/components/gym/gym-setup";
import { SafetyNote } from "@/components/gym/safety-note";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getGym, type MyPlan } from "@/lib/data/gym";
import { addDays, formatDay, startOfWeek, type DateStr } from "@/lib/dates";
import { plural } from "@/lib/format";
import { exercises, gearChoices, getExercise } from "@/lib/gym/exercises";
import { getLevel } from "@/lib/gym/levels";
import { plansFor } from "@/lib/gym/plans";
import { weekStreak, type GymWeek } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/rig";

export const metadata: Metadata = {
  title: "Gym",
};

export default function GymPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GymContent />
    </Suspense>
  );
}

const motionOf = (id: string) => getExercise(id)!.motion;
const setupPictures = { motions: { boy: motionOf("biceps-curl"), girl: motionOf("biceps-curl") }, gearChoices };

async function GymContent() {
  const viewer = await getViewer();
  const { setup, plans: mine, weeks, recent } = await getGym(viewer);

  if (!setup) {
    return (
      <div className="space-y-8">
        <PageHeader
          title="Gym"
          description={`30-day workout plans for your home, with ${exercises.length} exercises shown step by step. Three questions first.`}
        />
        <GymSetupForm {...setupPictures} />
        <SafetyNote />
      </div>
    );
  }

  const others = plansFor(setup.figure).filter((plan) => !mine.some((item) => item.plan.id === plan.id));
  const workouts = weeks.reduce((sum, week) => sum + week.workouts, 0);
  const minutes = Math.round(weeks.reduce((sum, week) => sum + week.seconds, 0) / 60);
  const streak = weekStreak(weeks, viewer.today);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Gym"
        description={`30-day plans for your home. Your level: ${getLevel(setup.level).name}.`}
        actions={
          <>
            <Button variant="outline" size="lg" className="h-10 px-4" nativeButton={false} render={<Link href="/gym/exercises" />}>
              <LibraryBig data-icon="inline-start" />
              Exercises
            </Button>
            <GymSetupDialog setup={setup} {...setupPictures} />
          </>
        }
      />

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Your plans</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {mine.map((item) => (
              <MyPlanCard key={item.id} item={item} figure={setup.figure} today={viewer.today} />
            ))}
          </div>
        </section>
      )}

      {workouts > 0 && (
        <section className="space-y-4">
          <h2 className="text-base font-semibold">Your progress</h2>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <StatCard icon={Dumbbell} label="Workouts" value={workouts} hint="Finished so far" tone="primary" />
            <StatCard icon={Timer} label="Minutes" value={minutes} hint="Time spent training" />
            <StatCard icon={Flame} label="Week streak" value={streak} hint="Weeks in a row with a workout" tone="warm" />
          </div>
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Minutes per week</CardTitle>
                <CardDescription>The last 8 weeks</CardDescription>
              </CardHeader>
              <CardContent>
                <GymChart data={lastWeeks(weeks, viewer.today)} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Last workouts</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {recent.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Day {item.day} · {plural(item.exercises, "exercise")}
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                        <p>{formatDay(item.date, { month: "short", day: "numeric" })}</p>
                        <p>{Math.max(1, Math.round(item.seconds / 60))} min</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">{mine.length > 0 ? "More plans" : "Choose a plan"}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {others.map((plan) => (
              <Link
                key={plan.id}
                href={`/gym/${plan.id}`}
                className="overflow-hidden rounded-xl border bg-card transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <div className="bg-secondary p-2">
                  <ExerciseFigure motion={motionOf(plan.cover[setup.figure])} figure={setup.figure} className="h-28 sm:h-36" />
                </div>
                <div className="p-3 sm:p-4">
                  <h3 className="font-medium">{plan.name}</h3>
                  <p className="mt-0.5 text-xs text-pretty text-muted-foreground sm:text-sm">{plan.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <SafetyNote />
    </div>
  );
}

function MyPlanCard({ item, figure, today }: { item: MyPlan; figure: Figure; today: DateStr }) {
  const { plan, level, progress } = item;
  const { next, nextOn, trainedToday, percent } = progress;
  const resting = next && nextOn > today;
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex items-center gap-4">
        <div className="size-20 shrink-0 rounded-lg bg-secondary p-1.5 sm:size-24">
          <ExerciseFigure motion={motionOf(plan.cover[figure])} figure={figure} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/gym/${plan.id}`} className="font-medium hover:underline">
              {plan.name}
            </Link>
            <Badge variant="secondary">{getLevel(level).name}</Badge>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {!next
                ? "All 30 days done"
                : resting
                  ? `${trainedToday ? "Done for today" : "Rest day"}. Day ${next.day} is on ${formatDay(nextOn, { weekday: "long" })}`
                  : `Day ${next.day} · about ${next.minutes} min`}
            </p>
            <Button
              size="sm"
              variant={next && !resting ? "default" : "outline"}
              nativeButton={false}
              render={<Link href={next && !resting ? `/gym/${plan.id}/${next.day}` : `/gym/${plan.id}`} />}
            >
              {next && !resting ? "Go to workout" : "See plan"}
              <ChevronRight data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function lastWeeks(weeks: GymWeek[], today: DateStr) {
  const thisWeek = startOfWeek(today);
  return Array.from({ length: 8 }, (_, index) => {
    const week = addDays(thisWeek, (index - 7) * 7);
    const found = weeks.find((item) => item.week === week);
    const label = formatDay(week, { month: "short", day: "numeric" });
    return { label, full: `Week of ${label}`, minutes: Math.round((found?.seconds ?? 0) / 60), workouts: found?.workouts ?? 0 };
  });
}
