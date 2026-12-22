import Link from "next/link";
import { Settings2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { SegmentedLinks } from "@/components/app/segmented-links";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "today", href: "/gym", label: "Today" },
  { id: "plans", href: "/gym/plans", label: "Plans" },
  { id: "progress", href: "/gym/progress", label: "Progress" },
  { id: "exercises", href: "/gym/exercises", label: "Exercises" },
] as const;

/** Title and tabs of the four Gym pages. */
export function GymHeader({ active }: { active: (typeof tabs)[number]["id"] }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-between gap-4">
        <PageHeader title="Gym" />
        <SettingsLink className="sm:hidden" />
      </div>
      <div className="flex items-center gap-2">
        <SegmentedLinks
          className="flex w-full sm:inline-flex sm:w-auto [&>a]:flex-1 [&>a]:text-center max-sm:[&>a]:px-1"
          items={tabs.map(({ id, href, label }) => ({ href, label, active: id === active }))}
        />
        <SettingsLink className="max-sm:hidden" />
      </div>
    </div>
  );
}

function SettingsLink({ className }: { className: string }) {
  return (
    <Link
      href="/gym/settings"
      aria-label="Gym settings"
      title="Gym settings"
      className={cn(buttonVariants({ variant: "outline", size: "icon-lg" }), "size-10", className)}
    >
      <Settings2 />
    </Link>
  );
}
