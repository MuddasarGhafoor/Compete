"use client";

import { useDeferredValue, useState } from "react";
import { Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { ExerciseDialog } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { plural } from "@/lib/format";
import { areas, exercises, gearChoices } from "@/lib/gym/exercises";
import { getLevel, levels } from "@/lib/gym/levels";
import type { Figure } from "@/lib/gym/rig";
import { cn } from "@/lib/utils";

const PAGE = 24;
const areaItems = [{ id: "all", name: "All" }, ...areas];
const gearItems = { all: "Any equipment", none: "No equipment", ...Object.fromEntries(gearChoices.map((item) => [item.id, item.name])) };
const levelItems = { all: "Any level", ...Object.fromEntries(levels.map((item) => [String(item.number), item.name])) };

export function ExerciseLibrary({ initialFigure }: { initialFigure: Figure }) {
  const [figure, setFigure] = useState(initialFigure);
  const [filters, setFilters] = useState({ area: "all", gear: "all", level: "all", text: "" });
  const [shown, setShown] = useState(PAGE);
  const search = useDeferredValue(filters.text).trim().toLowerCase();

  const change = (next: Partial<typeof filters>) => {
    setFilters({ ...filters, ...next });
    setShown(PAGE);
  };
  const found = exercises.filter(
    (exercise) =>
      (filters.area === "all" || exercise.area === filters.area) &&
      (filters.gear === "all" || exercise.gear === filters.gear) &&
      (filters.level === "all" || String(exercise.level) === filters.level) &&
      (!search || `${exercise.name} ${exercise.muscles}`.toLowerCase().includes(search)),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={filters.text}
            onChange={(event) => change({ text: event.target.value })}
            placeholder="Search by name or muscle"
            aria-label="Search exercises"
            className="h-10 pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex">
          <FilterSelect label="Equipment" items={gearItems} value={filters.gear} onChange={(gear) => change({ gear })} />
          <FilterSelect label="Level" items={levelItems} value={filters.level} onChange={(level) => change({ level })} />
        </div>
        <div className="inline-flex self-start rounded-lg bg-muted p-1 md:self-auto" role="group" aria-label="Figure">
          {(["boy", "girl"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={figure === item}
              onClick={() => setFigure(item)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                figure === item ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item === "boy" ? "Boy" : "Girl"}
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {areaItems.map(({ id, name }) => (
          <Button
            key={id}
            size="sm"
            variant={filters.area === id ? "default" : "outline"}
            aria-pressed={filters.area === id}
            onClick={() => change({ area: id })}
          >
            {name}
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {plural(found.length, "exercise")}
      </p>

      {found.length === 0 ? (
        <EmptyState icon={SearchX} title="Nothing found" description="Try another word, or remove a filter." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
          {found.slice(0, shown).map((exercise) => (
            <ExerciseDialog
              key={exercise.id}
              exercise={exercise}
              figure={figure}
              trigger={
                <button
                  type="button"
                  className="flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              }
            >
              <span className="block w-full bg-secondary p-2">
                <ExerciseFigure motion={exercise.motion} figure={figure} className="h-28 sm:h-36" />
              </span>
              <span className="block p-3">
                <span className="block text-sm font-medium">{exercise.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {getLevel(exercise.level).name} · {exercise.muscles}
                </span>
              </span>
            </ExerciseDialog>
          ))}
        </div>
      )}

      {found.length > shown && (
        <div className="flex justify-center">
          <Button variant="outline" size="lg" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select items={items} value={value} onValueChange={(next) => onChange(next ?? "all")}>
      <SelectTrigger aria-label={label} className="w-full data-[size=default]:h-10 md:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {/* Keeps the given order ("1" to "6" would otherwise move before "all") */}
        {["all", ...Object.keys(items).filter((key) => key !== "all")].map((key) => (
          <SelectItem key={key} value={key}>
            {items[key]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
