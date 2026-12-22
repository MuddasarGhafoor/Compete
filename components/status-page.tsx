import { cn } from "@/lib/utils";

type Day = "done" | "missed" | "ahead";

type StatusPageProps = {
  /** The row of days above the title: a streak with a gap in it. */
  days: readonly Day[];
  title: string;
  /** Second half of the title, in green italics. */
  accent: string;
  text: string;
  /** Buttons */
  children: React.ReactNode;
  className?: string;
};

const dayClass: Record<Day, string> = {
  done: "bg-primary",
  missed: "border-2 border-dashed border-warm",
  ahead: "bg-muted-foreground/25",
};

/** The middle of the 404 and error pages. No hooks, so server and client pages can both use it. */
export function StatusPage({ days, title, accent, text, children, className }: StatusPageProps) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center py-16 text-center", className)}>
      <div aria-hidden className="flex gap-2.5 sm:gap-3">
        {days.map((day, index) => (
          <span
            key={index}
            style={{ animationDelay: `${index * 90}ms` }}
            className={cn(
              "size-8 rounded-full fill-mode-backwards motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:zoom-in-50 sm:size-10",
              dayClass[day],
            )}
          />
        ))}
      </div>
      <h1 className="mt-8 font-display text-4xl leading-[1.1] font-medium tracking-tight text-balance sm:text-5xl">
        {title} <span className="text-primary italic">{accent}</span>
      </h1>
      <p className="mt-4 max-w-md text-pretty text-muted-foreground">{text}</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div>
    </div>
  );
}

export const notFoundDays = ["done", "done", "done", "missed", "ahead", "ahead", "ahead"] as const;
export const errorDays = ["done", "done", "done", "done", "done", "done", "missed"] as const;
