import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { PageSkeleton } from "@/components/app/require-session";
import { GymSettings } from "@/components/gym/gym-settings";
import { SafetyNote } from "@/components/gym/safety-note";
import { getViewer } from "@/lib/data/core";
import { getMyGym } from "@/lib/data/gym";
import { setupPictures } from "@/lib/gym/pictures";

export const metadata: Metadata = {
  title: "Gym settings",
};

export default function GymSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link href="/gym" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          Gym
        </Link>
        <PageHeader title="Gym settings" description="Change one answer without going through the others." />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  const viewer = await getViewer();
  const { setup } = await getMyGym(viewer);
  if (!setup) redirect("/gym");
  const { figure, goal, level, gear, units, shareWorkouts, trackHabit } = setup;
  return (
    <div className="space-y-8">
      <GymSettings setup={{ figure, goal, level, gear, units, shareWorkouts, trackHabit }} pictures={setupPictures} />
      <SafetyNote />
    </div>
  );
}
