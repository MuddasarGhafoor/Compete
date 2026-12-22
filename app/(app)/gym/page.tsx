import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck, Flame, PartyPopper, Play, Sofa, Timer } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { StatCard } from "@/components/app/stat-card";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { GymHeader } from "@/components/gym/gym-header";
import { GymWeekStrip } from "@/components/gym/gym-week-strip";
import { GymWizard } from "@/components/gym/gym-wizard";
import { FirstPlanForm, StartPlanDialog } from "@/components/gym/plan-actions";
import { SafetyNote } from "@/components/gym/safety-note";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getGymWeeks, getMyGym, getWorkoutsSince, otherPlans, type GymSetup, type MyPlan } from "@/lib/data/gym";
import { addDays, formatDay, startOfWeek } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getExercise } from "@/lib/gym/exercises";
import { getGoal } from "@/lib/gym/goals";
import { getLevel } from "@/lib/gym/levels";
import { setupPictures } from "@/lib/gym/pictures";
import { averageMinutes, getPlan, planWorkouts } from "@/lib/gym/plans";
import { gymCalendar, weekStreak } from "@/lib/gym/progress";
import { suggestDays } from "@/lib/gym/schedule";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Gym",
};

export default function GymPage() {
  return (
    <div className="space-y-6">
      <GymHeader active="today" />
      <Suspense fallback={<PageSkeleton />}>
        <GymToday />
      </Suspense>
    </div>
  );
}

async function GymToday() {
  const viewer = await getViewer();
  const monday = startOfWeek(viewer.today);
  const [{ setup, plans }, weeks, thisWeek] = await Promise.all([
    getMyGym(viewer),
    getGymWeeks(viewer.id),
    getWorkoutsSince(viewer.id, monday),
  ]);

  if (!setup) {
    return (
      <div className="space-y-8">
        <GymWizard pictures={setupPictures} />
        <SafetyNote />
      </div>
    );
  }
  if (plans.length === 0) return <FirstPlan setup={setup} />;

  const due = plans.filter((item) => item.progress.dueToday);
  const trained = thisWeek.filter((workout) => workout.date === viewer.today);
  const finished = plans.filter((item) => !item.progress.next);
  const upcoming = plans
    .filter((item) => item.progress.next && !item.progress.dueToday)
    .sort((a, b) => (a.progress.nextOn < b.progress.nextOn ? -1 : 1));
  const calendar = gymCalendar(
    monday,
    addDays(monday, 6),
    viewer.today,
    plans.map((item) => ({ ...item, id: item.plan.id, name: item.plan.name, finished: !item.progress.next })),
    thisWeek,
  );
  const minutes = Math.ceil(thisWeek.reduce((sum, workout) => sum + workout.seconds, 0) / 60);
  const left = calendar.filter((day) => day.state === "planned").reduce((sum, day) => sum + day.planned.length, 0);

  return (
    <div className="space-y-6">
      <GymWeekStrip days={calendar} today={viewer.today} />

      {due.map((item) => (
        <DueWorkout key={item.id} item={item} setup={setup} />
      ))}

      {due.length === 0 && (finished.length < plans.length || trained.length > 0) && (
        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-xl",
                trained.length > 0 ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
              )}
            >
              {trained.length > 0 ? <CalendarCheck className="size-6" /> : <Sofa className="size-6" />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold">{trained.length > 0 ? "Done for today" : "Rest day"}</h2>
              <p className="text-pretty text-muted-foreground">
                {trained.length > 0
                  ? `${plural(trained.length, "workout")}, ${plural(Math.max(1, Math.round(trained.reduce((sum, item) => sum + item.seconds, 0) / 60)), "minute")}. `
                  : "Muscles grow while you rest. "}
                {upcoming[0] && <NextUp item={upcoming[0]} />}
              </p>
            </div>
            {trained.length === 0 && upcoming[0] && (
              <Link href={workoutHref(upcoming[0])} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 px-4")}>
                Train anyway
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {finished.map((item) => (
        <Card key={item.id}>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-warm/20 text-warm">
              <PartyPopper className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold">You finished {item.plan.name}</h2>
              <p className="text-muted-foreground">All {item.workouts.length} workouts done. Do it again a level higher, or pick another plan.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <StartPlanDialog
                again
                label="Do it again"
                plan={{ id: item.plan.id, name: item.plan.name }}
                others={otherPlans(plans, item.plan.id)}
                value={{ level: Math.min(6, item.level + 1) as MyPlan["level"], days: item.days }}
              />
              <Link href="/gym/plans" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}>
                Other plans
              </Link>
            </div>
          </CardContent>
        </Card>
      ))}

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard
          icon={CalendarCheck}
          label="This week"
          value={left > 0 ? `${thisWeek.length} of ${thisWeek.length + left}` : thisWeek.length}
          hint={left > 0 ? "Workouts done" : thisWeek.length === 1 ? "Workout done, none left" : "Workouts done, none left"}
          tone="primary"
        />
        <StatCard icon={Timer} label="Time" value={`${minutes} min`} hint="Trained this week" />
        <StatCard icon={Flame} label="Streak" value={plural(weekStreak(weeks, viewer.today), "week")} hint="In a row with a workout" tone="warm" />
      </div>
    </div>
  );
}

const workoutHref = (item: MyPlan) => `/gym/${item.plan.id}/${item.progress.next!.number}`;

function NextUp({ item }: { item: MyPlan }) {
  return (
    <>
      Next: <span className="text-foreground">{item.plan.name}</span> on{" "}
      {formatDay(item.progress.nextOn, { weekday: "long" })}.
    </>
  );
}

/** The one thing to do today. */
function DueWorkout({ item, setup }: { item: MyPlan; setup: GymSetup }) {
  const next = item.progress.next!;
  const first = next.items.find((entry) => entry.part === "main") ?? next.items[0];
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid sm:grid-cols-[15rem_1fr]">
        <div className="bg-secondary p-4">
          <ExerciseFigure motion={first.exercise.motion} figure={setup.figure} className="h-40 sm:h-52" />
        </div>
        <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">
              {item.plan.name} · workout {next.number} of {item.workouts.length}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{next.title}</h2>
            <p className="mt-1 text-muted-foreground">
              About {next.minutes} minutes · {plural(next.items.length, "exercise")}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href={`${workoutHref(item)}?start=1`} className={cn(buttonVariants({ size: "lg" }), "h-12 px-8 text-base")}>
              <Play data-icon="inline-start" />
              Start workout
            </Link>
            <Link href={workoutHref(item)} className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-12 px-5")}>
              See the exercises
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Right after the setup: one suggestion, ready to start. */
function FirstPlan({ setup }: { setup: GymSetup }) {
  const goal = getGoal(setup.goal);
  const plan = getPlan(goal.plans[setup.figure][0])!;
  const days = suggestDays(plan.id, getLevel(setup.level).perWeek, []);
  const minutes = averageMinutes(planWorkouts(plan, setup, days));
  return (
    <div className="space-y-6">
      <Card className="mx-auto w-full max-w-3xl gap-0 overflow-hidden py-0">
        <div className="flex items-center gap-4 bg-secondary p-4 sm:gap-6 sm:p-6">
          <div className="size-28 shrink-0 sm:size-36">
            <ExerciseFigure motion={getExercise(plan.cover[setup.figure])!.motion} figure={setup.figure} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Our suggestion for you</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{plan.name}</h2>
            <p className="mt-1 text-pretty text-muted-foreground">
              {plan.description} About {minutes} minutes a workout.
            </p>
          </div>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <FirstPlanForm
            key={plan.id}
            plan={{ id: plan.id, name: plan.name }}
            others={[]}
            value={{ level: setup.level, days }}
          />
          <p className="text-sm text-muted-foreground">
            Want something else?{" "}
            <Link href="/gym/plans" className="font-medium text-foreground underline underline-offset-4">
              See all plans
            </Link>
            . You can do more than one at a time.
          </p>
        </div>
      </Card>
      <SafetyNote />
    </div>
  );
}

