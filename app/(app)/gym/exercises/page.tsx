import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { PageSkeleton } from "@/components/app/require-session";
import { ExerciseLibrary } from "@/components/gym/exercise-library";
import { getViewer } from "@/lib/data/core";
import { getGymSetup } from "@/lib/data/gym";
import { exercises } from "@/lib/gym/exercises";

export const metadata: Metadata = {
  title: "Exercises",
};

export default function ExercisesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExercisesContent />
    </Suspense>
  );
}

async function ExercisesContent() {
  const viewer = await getViewer();
  const setup = await getGymSetup(viewer);
  return (
    <div className="space-y-6">
      <Link href="/gym" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Gym
      </Link>
      <PageHeader title="Exercises" description={`All ${exercises.length} exercises. Open one to see how it's done.`} />
      <ExerciseLibrary initialFigure={setup?.figure ?? "boy"} />
    </div>
  );
}
