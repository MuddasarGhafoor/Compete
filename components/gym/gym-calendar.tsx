"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayMark, describeDay } from "@/components/gym/gym-week-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, formatDay, WEEKDAY_LETTER, weekdayIndex, type DateStr } from "@/lib/dates";
import { gymCalendar } from "@/lib/gym/progress";
import { cn } from "@/lib/utils";

/** Months back that can be opened (the page loads half a year of workouts). */
const MONTHS_BACK = 5;

const firstOf = (day: DateStr): DateStr => `${day.slice(0, 7)}-01`;
const monthsFrom = (month: DateStr, count: number): DateStr => {
  let result = month;
  for (let index = 0; index < Math.abs(count); index++) result = firstOf(addDays(result, count > 0 ? 31 : -1));
  return result;
};

/** One month: trained, planned, missed and rest days. */
export function GymCalendar({
  today,
  plans,
  workouts,
}: {
  today: DateStr;
  plans: Parameters<typeof gymCalendar>[3];
  workouts: Parameters<typeof gymCalendar>[4];
}) {
  const current = firstOf(today);
  const [offset, setOffset] = useState(0);
  const month = monthsFrom(current, offset);
  const days = gymCalendar(month, addDays(monthsFrom(month, 1), -1), today, plans, workouts);
  const trained = days.filter((day) => day.state === "done").length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle aria-live="polite">{formatDay(month, { month: "long", year: "numeric" })}</CardTitle>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Month before" disabled={offset <= -MONTHS_BACK} onClick={() => setOffset(offset - 1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" aria-label="Month after" disabled={offset >= 1} onClick={() => setOffset(offset + 1)}>
            <ChevronRight />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-7 justify-items-center gap-y-1.5">
          {WEEKDAY_LETTER.map((letter, index) => (
            <span key={index} className="pb-1 text-xs text-muted-foreground" aria-hidden>
              {letter}
            </span>
          ))}
          {days.map((day, index) => (
            <div
              key={day.date}
              title={describeDay(day, today)}
              style={index === 0 ? { gridColumnStart: weekdayIndex(day.date) + 1 } : undefined}
              className={cn("rounded-full p-1", day.date === today && "bg-warm/25")}
            >
              <DayMark state={day.state}>{Number(day.date.slice(8))}</DayMark>
              <span className="sr-only">{describeDay(day, today)}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-xs text-muted-foreground" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-primary" />
            Trained ({trained})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-full border-2 border-primary" />
            Planned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-full border border-dashed border-foreground/40" />
            Missed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-full bg-warm/40" />
            Today
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
