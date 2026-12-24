import Link from "next/link";
import { ChevronRight, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { SegmentedLinks } from "@/components/app/segmented-links";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "train", href: "/gym", label: "Train", description: "Today's workout and your plans" },
  { id: "explore", href: "/gym/explore", label: "Explore", description: "Find plans and exercises" },
  { id: "history", href: "/gym/history", label: "History", description: "What you've done so far" },
] as const;

/** Title and tabs, the same on every Gym page. `active` is null in the settings. */
export function GymHeader({ active }: { active: (typeof tabs)[number]["id"] | null }) {
  const tab = tabs.find((item) => item.id === active);
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Gym" description={tab?.description ?? "Your gym settings"} />
        <SettingsLink active={!active} className="sm:hidden" />
      </div>
      <div className="flex items-center gap-2">
        <SegmentedLinks
          className="flex w-full sm:inline-flex sm:w-auto [&>a]:flex-1 [&>a]:px-5 [&>a]:py-2 [&>a]:text-center"
          items={tabs.map(({ id, href, label }) => ({ href, label, active: id === active }))}
        />
        <SettingsLink active={!active} className="max-sm:hidden" />
      </div>
    </div>
  );
}

function SettingsLink({ active, className }: { active: boolean; className: string }) {
  return (
    <Link
      href="/gym/settings"
      aria-label="Gym settings"
      aria-current={active ? "page" : undefined}
      title="Gym settings"
      className={cn(buttonVariants({ variant: active ? "secondary" : "outline", size: "icon-lg" }), "size-10", className)}
    >
      <Settings2 />
    </Link>
  );
}

/** Where you are, one level below a tab: "Explore > Abs". */
export function GymPath({ href, parent, current }: { href: string; parent: string; current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1.5 text-sm">
        <li>
          <Link href={href} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {parent}
          </Link>
        </li>
        <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
        <li aria-current="page" className="font-medium">
          {current}
        </li>
      </ol>
    </nav>
  );
}
