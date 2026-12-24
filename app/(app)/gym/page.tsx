import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck, PartyPopper, Plus, Sofa } from "lucide-react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { GymHeader } from "@/components/gym/gym-header";
import { GymWeekStrip } from "@/components/gym/gym-week-strip";
import { GymWizard } from "@/components/gym/gym-wizard";
import { FirstPlanForm, PlanMenu, StartPlanDialog } from "@/components/gym/plan-actions";
import { PlanWeeks } from "@/components/gym/plan-weeks";
import { SafetyNote } from "@/components/gym/safety-note";
import { StartWorkoutButton, WorkoutButton, WorkoutPanels } from "@/components/gym/workout-panel";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getExerciseHistory, getMyGym, getWorkoutsSince, otherPlans, type GymSetup, type MyPlan } from "@/lib/data/gym";
import { addDays, describeSchedule, formatDay, startOfWeek } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getExercise } from "@/lib/gym/exercises";
import { getGoal } from "@/lib/gym/goals";
import { getLevel } from "@/lib/gym/levels";
import { setupPictures } from "@/lib/gym/pictures";
import { averageMinutes, getPlan, planWorkouts } from "@/lib/gym/plans";
import { gymCalendar } from "@/lib/gym/progress";
import { suggestDays } from "@/lib/gym/schedule";
import type { Figure } from "@/lib/gym/rig";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Gym",
};

export default function GymPage() {
  return (
    <div className="space-y-6">
      <GymHeader active="train" />
      <Suspense fallback={<PageSkeleton />}>
        <Train />
      </Suspense>
    </div>
  );
}

async function Train() {
  const viewer = await getViewer();
  const monday = startOfWeek(viewer.today);
  const [{ setup, plans }, thisWeek, history] = await Promise.all([
    getMyGym(viewer),
    getWorkoutsSince(viewer.id, monday),
    getExerciseHistory(viewer.id),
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
  const left = calendar.filter((day) => day.state === "planned").reduce((sum, day) => sum + day.planned.length, 0);

  return (
    <WorkoutPanels
      plans={plans.map(({ id, plan, level, days, progress }) => ({
        id: plan.id,
        level,
        days,
        others: otherPlans(plans, plan.id),
        mine: {
          rowId: id,
          next: progress.next?.number ?? null,
          done: [...progress.done],
          dueToday: progress.dueToday,
          nextOn: progress.nextOn,
        },
      }))}
      setup={{ figure: setup.figure, gear: setup.gear }}
      units={setup.units}
      today={viewer.today}
      history={history}
    >
      <div className="space-y-8">
        <section aria-label="Today" className="space-y-4">
          {due.map((item) => (
            <DueWorkout key={item.id} item={item} figure={setup.figure} />
          ))}
          {due.length === 0 && (upcoming.length > 0 || trained.length > 0) && <NothingDue trained={trained} next={upcoming[0]} />}
          {finished.map((item) => (
            <FinishedPlan key={item.id} item={item} plans={plans} />
          ))}
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight">This week</h2>
            <p className="text-sm text-muted-foreground tabular-nums">
              {left > 0 ? `${thisWeek.length} of ${thisWeek.length + left} workouts done` : `${plural(thisWeek.length, "workout")} done`}
            </p>
          </div>
          <GymWeekStrip days={calendar} today={viewer.today} />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{plans.length === 1 ? "Your plan" : "Your plans"}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Tap a number to see that workout. Miss a day and the plan waits for you.</p>
          </div>
          <div className={cn("grid items-start gap-4", plans.length > 1 && "lg:grid-cols-2")}>
            {plans.map((item) => (
              <PlanCard key={item.id} item={item} plans={plans} figure={setup.figure} />
            ))}
          </div>
          <Link href="/gym/explore" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 w-full border-dashed sm:w-auto sm:px-5")}>
            <Plus data-icon="inline-start" />
            Add another plan
          </Link>
        </section>
      </div>
    </WorkoutPanels>
  );
}

/** The one thing to do today. */
function DueWorkout({ item, figure }: { item: MyPlan; figure: Figure }) {
  const next = item.progress.next!;
  const first = next.items.find((entry) => entry.part === "main") ?? next.items[0];
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid sm:grid-cols-[18rem_1fr]">
        <div className="bg-secondary p-4">
          <ExerciseFigure motion={first.exercise.motion} figure={figure} className="h-44 sm:h-56" />
        </div>
        <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
          <div>
            <p className="text-sm text-muted-foreground">
              Today · {item.plan.name}, workout {next.number} of {item.workouts.length}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{next.title}</h2>
            <p className="mt-1 text-muted-foreground">
              About {next.minutes} minutes · {plural(next.items.length, "exercise")}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <StartWorkoutButton plan={item.plan.id} number={next.number} className="h-12 px-8 text-base" />
            <WorkoutButton
              plan={item.plan.id}
              number={next.number}
              className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-12 px-5")}
            >
              See the exercises
            </WorkoutButton>
          </div>
        </div>
      </div>
    </Card>
  );
}

/** Done for today, or a rest day. */
function NothingDue({ trained, next }: { trained: { seconds: number }[]; next?: MyPlan }) {
  const done = trained.length > 0;
  const minutes = Math.max(1, Math.round(trained.reduce((sum, item) => sum + item.seconds, 0) / 60));
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-xl",
            done ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
          )}
        >
          {done ? <CalendarCheck className="size-6" /> : <Sofa className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{done ? "Done for today" : "Rest day"}</h2>
          <p className="text-pretty text-muted-foreground">
            {done ? `${plural(trained.length, "workout")}, ${plural(minutes, "minute")}. ` : "Muscles grow while you rest. "}
            {next && (
              <>
                Next: <span className="text-foreground">{next.plan.name}</span> on {formatDay(next.progress.nextOn, { weekday: "long" })}.
              </>
            )}
          </p>
        </div>
        {next && (
          <WorkoutButton
            plan={next.plan.id}
            number={next.progress.next!.number}
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 px-4")}
          >
            See next workout
          </WorkoutButton>
        )}
      </CardContent>
    </Card>
  );
}

function FinishedPlan({ item, plans }: { item: MyPlan; plans: MyPlan[] }) {
  return (
    <Card>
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
          <Link href="/gym/explore" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}>
            Other plans
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

/** A running plan: where you are in it, week by week. */
function PlanCard({ item, plans, figure }: { item: MyPlan; plans: MyPlan[]; figure: Figure }) {
  const { plan, level, days, progress, workouts } = item;
  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-16 w-20 shrink-0 rounded-lg bg-secondary p-1">
            <ExerciseFigure motion={getExercise(plan.cover[figure])!.motion} figure={figure} still />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">{plan.name}</h3>
            <p className="text-sm text-muted-foreground">
              {getLevel(level).name} · {describeSchedule(days)}
            </p>
          </div>
          <PlanMenu plan={{ id: plan.id, name: plan.name }} others={otherPlans(plans, plan.id)} value={{ level, days }} />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress.percent}%` }} />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {progress.next ? `${progress.next.number - 1} of ${workouts.length} done` : "Finished"}
          </span>
        </div>
        <PlanWeeks
          plan={plan}
          workouts={workouts}
          next={progress.next?.number}
          done={progress.done}
          className={cn(plans.length === 1 && "sm:grid-cols-2 xl:grid-cols-4 xl:[&>li]:flex-col xl:[&>li]:items-start")}
        />
      </CardContent>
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
            <Link href="/gym/explore" className="font-medium text-foreground underline underline-offset-4">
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

