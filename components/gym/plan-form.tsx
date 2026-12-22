"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import { FormSection } from "@/components/app/form-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { describeSchedule, WEEKDAY_LONG, WEEKDAY_SHORT } from "@/lib/dates";
import { plural } from "@/lib/format";
import type { LevelNumber } from "@/lib/gym/exercises/types";
import { getLevel, levels } from "@/lib/gym/levels";
import { PLAN_WEEKS, restNotes, type OtherPlan, type PlanId } from "@/lib/gym/schedule";
import { cn } from "@/lib/utils";

export type PlanFormValue = { level: LevelNumber; days: number[] };
export type PlanFormProps = {
  plan: { id: PlanId; name: string };
  /** The person's other running plans, for the advice about rest */
  others: OtherPlan[];
};

const levelItems = levels.map(({ number, name }) => ({ value: number, label: name }));

export function usePlanForm(initial: PlanFormValue) {
  return useState<PlanFormValue>(initial);
}

/** Weekdays and level of a plan, with friendly notes about rest. */
export function PlanFields({
  plan,
  others,
  value,
  onChange,
}: PlanFormProps & { value: PlanFormValue; onChange: (value: PlanFormValue) => void }) {
  const levelId = useId();
  const notes = restNotes(plan, value.days, others);
  const total = value.days.length * PLAN_WEEKS;

  return (
    <div className="space-y-6">
      <FormSection
        label="Workout days"
        hint={
          total > 0
            ? `${describeSchedule(value.days)}: ${plural(total, "workout")} in ${PLAN_WEEKS} weeks`
            : "Pick at least one day."
        }
      >
        <DayPicker plan={plan.name} days={value.days} others={others} onChange={(days) => onChange({ ...value, days })} />
        <ul className="space-y-1.5" aria-live="polite">
          {notes.map((note) => (
            <li key={note} className="flex gap-2 text-sm text-pretty text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-warm" />
              {note}
            </li>
          ))}
        </ul>
      </FormSection>
      <FormSection label="Level" hint={`${getLevel(value.level).who}.`} htmlFor={levelId}>
        <Select items={levelItems} value={value.level} onValueChange={(level) => level && onChange({ ...value, level })}>
          <SelectTrigger id={levelId} className="w-full data-[size=default]:h-10 sm:w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {levelItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormSection>
    </div>
  );
}

/** Seven buttons, Monday to Sunday. A dot marks days that already have a workout of another plan. */
function DayPicker({
  plan,
  days,
  others,
  onChange,
}: {
  plan: string;
  days: number[];
  others: OtherPlan[];
  onChange: (days: number[]) => void;
}) {
  const toggle = (day: number) =>
    onChange(days.includes(day) ? days.filter((item) => item !== day) : [...days, day].sort((a, b) => a - b));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={`Days for ${plan}`}>
        {WEEKDAY_SHORT.map((name, day) => {
          const on = days.includes(day);
          const taken = others.filter((other) => other.days.includes(day)).map((other) => other.name);
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              aria-label={`${WEEKDAY_LONG[day]}${taken.length ? `, already has ${taken.join(" and ")}` : ""}`}
              title={taken.length ? `Also ${taken.join(" and ")}` : undefined}
              onClick={() => toggle(day)}
              className={cn(
                "relative grid h-12 place-items-center rounded-lg border text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm",
                on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
              )}
            >
              {name}
              {taken.length > 0 && <span className="absolute bottom-1.5 size-1 rounded-full bg-warm" />}
            </button>
          );
        })}
      </div>
      {others.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-1.5 rounded-full bg-warm" />
          Days with a workout from another plan
        </p>
      )}
    </div>
  );
}
