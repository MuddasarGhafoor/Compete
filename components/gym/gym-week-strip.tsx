import { Check } from "lucide-react";
import { formatDay, WEEKDAY_SHORT, type DateStr } from "@/lib/dates";
import { joinWords } from "@/lib/format";
import type { CalendarDay } from "@/lib/gym/progress";
import { cn } from "@/lib/utils";

/** What a day looks like in words, for tooltips and screen readers. */
export function describeDay({ date, state, done, planned }: CalendarDay, today: DateStr): string {
  const day = formatDay(date, { weekday: "long", month: "long", day: "numeric" });
  const text = {
    done: `trained (${joinWords(done)})`,
    missed: `missed (${joinWords(planned)})`,
    planned: `${date === today ? "to do" : "planned"} (${joinWords(planned)})`,
    rest: "rest",
  }[state];
  return `${day}: ${text}`;
}

/** This week, Monday to Sunday: what's planned and what's done. */
export function GymWeekStrip({ days, today }: { days: CalendarDay[]; today: DateStr }) {
  return (
    <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {days.map((day, index) => (
        <li
          key={day.date}
          title={describeDay(day, today)}
          className={cn(
            "flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5",
            day.date === today ? "bg-card" : "border-transparent",
          )}
        >
          <span className={cn("text-xs text-muted-foreground", day.date === today && "font-semibold text-foreground")}>
            {WEEKDAY_SHORT[index]}
          </span>
          <DayMark state={day.state} />
          <span className="sr-only">{describeDay(day, today)}</span>
          <span className="hidden w-full truncate text-center text-xs text-muted-foreground sm:block" aria-hidden>
            {day.state === "rest" ? "Rest" : joinWords(day.state === "done" ? day.done : day.planned)}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Filled = trained, ring = planned, dashed = missed, small dot = rest. */
export function DayMark({ state, children }: { state: CalendarDay["state"]; children?: React.ReactNode }) {
  return (
    <span
      className={cn(
        "grid size-8 place-items-center rounded-full text-xs tabular-nums",
        state === "done" && "bg-primary text-primary-foreground",
        state === "planned" && "border-2 border-primary",
        state === "missed" && "border border-dashed border-foreground/40 text-muted-foreground",
        state === "rest" && "text-muted-foreground",
      )}
      aria-hidden
    >
      {children ?? (state === "done" ? <Check className="size-4" /> : state === "rest" ? <span className="size-1.5 rounded-full bg-foreground/20" /> : null)}
    </span>
  );
}
