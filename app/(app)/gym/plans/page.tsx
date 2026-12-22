import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { GymHeader } from "@/components/gym/gym-header";
import { PlanMenu } from "@/components/gym/plan-actions";
import { SafetyNote } from "@/components/gym/safety-note";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getMyGym, otherPlans, type MyPlan } from "@/lib/data/gym";
import { describeSchedule } from "@/lib/dates";
import { getExercise } from "@/lib/gym/exercises";
import { getGoal } from "@/lib/gym/goals";
import { getLevel } from "@/lib/gym/levels";
import { plansFor, type Plan } from "@/lib/gym/plans";
import type { Figure } from "@/lib/gym/rig";

export const metadata: Metadata = {
  title: "Gym plans",
};

export default function PlansPage() {
  return (
    <div className="space-y-6">
      <GymHeader active="plans" />
      <Suspense fallback={<PageSkeleton />}>
        <PlansContent />
      </Suspense>
    </div>
  );
}

async function PlansContent() {
  const viewer = await getViewer();
  const { setup, plans: mine } = await getMyGym(viewer);
  if (!setup) redirect("/gym");

  const goal = getGoal(setup.goal);
  const rest = plansFor(setup.figure).filter((plan) => !mine.some((item) => item.plan.id === plan.id));
  const suggested = goal.plans[setup.figure];
  const forGoal = rest.filter((plan) => suggested.includes(plan.id));
  const more = rest.filter((plan) => !suggested.includes(plan.id));

  return (
    <div className="space-y-8">
      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">Your plans</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {mine.map((item) => (
              <MyPlanCard key={item.id} item={item} all={mine} figure={setup.figure} />
            ))}
          </div>
        </section>
      )}
      <PlanGrid title={`For your goal: ${goal.name.toLowerCase()}`} plans={forGoal} figure={setup.figure} />
      <PlanGrid title={forGoal.length > 0 ? "More plans" : "Add another plan"} plans={more} figure={setup.figure} />
      <SafetyNote />
    </div>
  );
}

function PlanGrid({ title, plans, figure }: { title: string; plans: Plan[]; figure: Figure }) {
  if (plans.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {plans.map((plan) => (
          <Link
            key={plan.id}
            href={`/gym/${plan.id}`}
            className="overflow-hidden rounded-xl border bg-card transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <div className="bg-secondary p-2">
              <ExerciseFigure motion={getExercise(plan.cover[figure])!.motion} figure={figure} still className="h-28 sm:h-36" />
            </div>
            <div className="p-3 sm:p-4">
              <h3 className="font-medium">{plan.name}</h3>
              <p className="mt-0.5 text-xs text-pretty text-muted-foreground sm:text-sm">{plan.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function MyPlanCard({ item, all, figure }: { item: MyPlan; all: MyPlan[]; figure: Figure }) {
  const { plan, level, days, progress, workouts } = item;
  return (
    <Card className="relative transition-shadow hover:shadow-md">
      <CardContent className="flex items-center gap-4">
        <div className="size-20 shrink-0 rounded-lg bg-secondary p-1.5 sm:size-24">
          <ExerciseFigure motion={getExercise(plan.cover[figure])!.motion} figure={figure} still />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* The whole card opens the plan; the menu button stays on top of it. */}
            <Link href={`/gym/${plan.id}`} className="font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
              {plan.name}
            </Link>
            <Badge variant="secondary">{getLevel(level).name}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{describeSchedule(days)}</p>
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress.percent}%` }} />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {progress.next ? `${progress.next.number - 1} of ${workouts.length}` : "Finished"}
            </span>
          </div>
        </div>
        <div className="relative z-10 self-start">
          <PlanMenu plan={{ id: plan.id, name: plan.name }} others={otherPlans(all, plan.id)} value={{ level, days }} />
        </div>
      </CardContent>
    </Card>
  );
}
