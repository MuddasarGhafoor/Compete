import Link from "next/link";
import { notFoundDays, StatusPage } from "@/components/status-page";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** For a friend or challenge that doesn't exist: keeps the app's sidebar. */
export default function AppNotFound() {
  return (
    <StatusPage
      days={notFoundDays}
      title="This page"
      accent="missed a day."
      text="It may have been deleted, or it isn't shared with you. Your streak is safe."
      className="min-h-[60dvh]"
    >
      <Link href="/today" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5")}>
        Back to today
      </Link>
    </StatusPage>
  );
}
