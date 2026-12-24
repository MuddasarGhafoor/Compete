import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/app/require-session";
import { GymHeader } from "@/components/gym/gym-header";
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
      <GymHeader active={null} />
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
