"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { errorDays, StatusPage } from "@/components/status-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ErrorContentProps = {
  error: unknown;
  retry: () => void;
  /** Where the second button goes */
  href: string;
  label: string;
  className?: string;
};

/** Shown by the error.tsx files when a page can't load. */
export function ErrorContent({ error, retry, href, label, className }: ErrorContentProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      days={errorDays}
      title="Something"
      accent="broke the chain."
      text="That's on us, not on you. Try again in a moment."
      className={className}
    >
      <Button size="lg" className="h-11 px-5" onClick={() => retry()}>
        <RotateCw data-icon="inline-start" />
        Try again
      </Button>
      {/* A plain link on purpose: a full page load clears whatever went wrong. */}
      <a href={href} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5")}>
        {label}
      </a>
    </StatusPage>
  );
}
