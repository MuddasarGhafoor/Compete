import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { ExerciseLibrary } from "@/components/gym/exercise-library";
import { GymHeader } from "@/components/gym/gym-header";
import { SafetyNote } from "@/components/gym/safety-note";
import { Badge } from "@/components/ui/badge";
import { getViewer } from "@/lib/data/core";
import { getExerciseHistory, getMyGym, type GymSetup, type MyPlan } from "@/lib/data/gym";
import { areas, getExercise } from "@/lib/gym/exercises";
import { getGoal } from "@/lib/gym/goals";
import { plansFor } from "@/lib/gym/plans";

export const metadata: Metadata = {
  title: "Explore the gym",
};

export default function ExplorePage(props: PageProps<"/gym/explore">) {
  return (
    <div className="space-y-6">
      <GymHeader active="explore" />
      <Suspense fallback={<PageSkeleton />}>
        <ExploreContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

/** Plans and body parts, or with `?part=` the exercises of one body part. */
async function ExploreContent({ searchParams }: Pick<PageProps<"/gym/explore">, "searchParams">) {
  const viewer = await getViewer();
  const [{ part }, { setup, plans }, history] = await Promise.all([searchParams, getMyGym(viewer), getExerciseHistory(viewer.id)]);
  const area = areas.find((item) => item.id === part)?.id ?? null;
  return (
    <div className="space-y-8">
      {setup && !area && <Plans setup={setup} mine={plans} />}
      <section className="space-y-3">
        {!area && <h2 className="text-lg font-semibold tracking-tight">Exercises by body part</h2>}
        <ExerciseLibrary
          key={area}
          area={area}
          figure={setup?.figure ?? "boy"}
          level={setup?.level ?? null}
          gear={setup?.gear ?? []}
          units={setup?.units ?? "kg"}
          history={history}
        />
      </section>
      <SafetyNote />
    </div>
  );
}

/** Every plan, the ones for your goal first. A row to swipe on phones, a grid on bigger screens. */
function Plans({ setup, mine }: { setup: GymSetup; mine: MyPlan[] }) {
  const { figure } = setup;
  const suggested = getGoal(setup.goal).plans[figure];
  const running = (id: string) => mine.some((item) => item.plan.id === id && item.progress.next);
  const order = (id: string) => (running(id) ? 2 : suggested.some((item) => item === id) ? 0 : 1);
  const plans = plansFor(figure).toSorted((a, b) => order(a.id) - order(b.id));
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Plans</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Four weeks each, on the days you pick. You can do more than one.</p>
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        {plans.map((plan) => (
          <li key={plan.id} className="w-36 shrink-0 snap-start sm:w-auto">
            <Link
              href={running(plan.id) ? "/gym" : `/gym/${plan.id}`}
              className="flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="block bg-secondary p-2">
                <ExerciseFigure motion={getExercise(plan.cover[figure])!.motion} figure={figure} still className="h-28 sm:h-36" />
              </span>
              <span className="flex flex-1 flex-col items-start gap-1 p-3 sm:p-4">
                <span className="font-medium">{plan.name}</span>
                <span className="text-xs text-pretty text-muted-foreground sm:text-sm">{plan.description}</span>
                {order(plan.id) !== 1 && (
                  <Badge variant={running(plan.id) ? "default" : "secondary"} className="mt-1">
                    {running(plan.id) ? "Doing now" : "For your goal"}
                  </Badge>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
