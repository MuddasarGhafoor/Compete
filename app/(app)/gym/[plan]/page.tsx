import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { GymHeader, GymPath } from "@/components/gym/gym-header";
import { StartPlanDialog } from "@/components/gym/plan-actions";
import { PlanWeeks } from "@/components/gym/plan-weeks";
import { SafetyNote } from "@/components/gym/safety-note";
import { WorkoutPanels } from "@/components/gym/workout-panel";
import { Card, CardContent } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getExerciseHistory, getMyGym, otherPlans } from "@/lib/data/gym";
import { getExercise } from "@/lib/gym/exercises";
import { getLevel } from "@/lib/gym/levels";
import { averageMinutes, getPlan, planWorkouts } from "@/lib/gym/plans";
import { PLAN_WEEKS, suggestDays } from "@/lib/gym/schedule";

export const metadata: Metadata = {
  title: "Workout plan",
};

export default function PlanPage(props: PageProps<"/gym/[plan]">) {
  return (
    <div className="space-y-6">
      <GymHeader active="explore" />
      <Suspense fallback={<PageSkeleton />}>
        <PlanContent params={props.params} />
      </Suspense>
    </div>
  );
}

/** A look at a plan before starting it. Plans someone is doing live on the Train tab only. */
async function PlanContent({ params }: Pick<PageProps<"/gym/[plan]">, "params">) {
  const viewer = await getViewer();
  const plan = getPlan((await params).plan);
  if (!plan) redirect("/gym/explore");
  const [{ setup, plans }, history] = await Promise.all([getMyGym(viewer), getExerciseHistory(viewer.id)]);
  if (!setup || plans.some((item) => item.plan.id === plan.id)) redirect("/gym");

  const { level, figure } = setup;
  const others = otherPlans(plans);
  const days = suggestDays(plan.id, getLevel(level).perWeek, others);
  const workouts = planWorkouts(plan, setup, days);

  return (
    <div className="space-y-6">
      <GymPath href="/gym/explore" parent="Explore" current={plan.name} />
      <Card className="gap-0 overflow-hidden py-0">
        <div className="grid sm:grid-cols-[18rem_1fr]">
          <div className="bg-secondary p-4">
            <ExerciseFigure motion={getExercise(plan.cover[figure])!.motion} figure={figure} className="h-44 sm:h-56" />
          </div>
          <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{plan.name}</h2>
              <p className="mt-1 text-pretty text-muted-foreground">{plan.description}</p>
              <p className="mt-3 text-sm">
                {getLevel(level).name} level · about {averageMinutes(workouts)} minutes a workout
              </p>
            </div>
            <div>
              <StartPlanDialog
                plan={{ id: plan.id, name: plan.name }}
                others={others}
                value={{ level, days }}
                className="h-12 w-full px-8 text-base sm:w-auto"
              />
            </div>
          </div>
        </div>
      </Card>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {workouts.length} workouts in {PLAN_WEEKS} weeks
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Tap a number to see its exercises. Each week asks a little more.</p>
        </div>
        <Card>
          <CardContent>
            <WorkoutPanels
              plans={[{ id: plan.id, level, days, others, mine: null }]}
              setup={{ figure, gear: setup.gear }}
              units={setup.units}
              today={viewer.today}
              history={history}
            >
              <PlanWeeks
                plan={plan}
                workouts={workouts}
                className="sm:grid-cols-2 xl:grid-cols-4 xl:[&>li]:flex-col xl:[&>li]:items-start"
              />
            </WorkoutPanels>
          </CardContent>
        </Card>
      </section>
      <SafetyNote />
    </div>
  );
}
