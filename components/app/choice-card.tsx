"use client";

import { cn } from "@/lib/utils";

/** A selectable card (one or several can be chosen, the parent decides). */
export function ChoiceCard({
  selected,
  onClick,
  title,
  hint,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  hint?: string;
  /** Picture above the title */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex flex-col items-start rounded-lg border bg-card px-3 py-2.5 text-left text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
        className,
      )}
    >
      {children}
      <span className="font-medium">{title}</span>
      {hint && <span className="text-xs text-pretty text-muted-foreground">{hint}</span>}
    </button>
  );
}
