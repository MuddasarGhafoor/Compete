import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/** In a gym challenge a finished workout is the check-in, so there's nothing to tap. */
export function GymChallengeStatus({ done, today = true }: { done: boolean; today?: boolean }) {
  if (done) {
    return (
      <span className="inline-flex h-7 shrink-0 items-center gap-1 text-sm font-medium text-primary">
        <Check className="size-4" />
        Trained
      </span>
    );
  }
  if (!today) return <span className="shrink-0 text-sm text-muted-foreground">No workout</span>;
  return (
    <Link href="/gym" className={buttonVariants({ variant: "outline", size: "sm" })}>
      Go train
    </Link>
  );
}
