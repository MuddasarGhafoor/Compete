import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseLibrary } from "@/components/gym/exercise-library";
import { GymHeader } from "@/components/gym/gym-header";
import { getViewer } from "@/lib/data/core";
import { getExerciseHistory, getMyGym } from "@/lib/data/gym";
import { areas } from "@/lib/gym/exercises";

export const metadata: Metadata = {
  title: "Exercises",
};

export default function ExercisesPage(props: PageProps<"/gym/exercises">) {
  return (
    <div className="space-y-6">
      <GymHeader active="exercises" />
      <Suspense fallback={<PageSkeleton />}>
        <ExercisesContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function ExercisesContent({ searchParams }: Pick<PageProps<"/gym/exercises">, "searchParams">) {
  const viewer = await getViewer();
  const [{ part }, { setup }, history] = await Promise.all([searchParams, getMyGym(viewer), getExerciseHistory(viewer.id)]);
  const area = areas.find((item) => item.id === part)?.id ?? null;
  return (
    <ExerciseLibrary
      key={area}
      area={area}
      figure={setup?.figure ?? "boy"}
      level={setup?.level ?? null}
      gear={setup?.gear ?? []}
      units={setup?.units ?? "kg"}
      history={history}
    />
  );
}
