"use client";

import { createContext, use, useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { ChevronRight, CircleCheck, Play } from "lucide-react";
import { ExerciseDialog } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { StartPlanDialog } from "@/components/gym/plan-actions";
import { newSession, readSession, WorkoutPlayer, type Session } from "@/components/gym/workout-player";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDay, type DateStr } from "@/lib/dates";
import { plural } from "@/lib/format";
import { getLevel } from "@/lib/gym/levels";
import { describeAmount, getPlan, planWorkouts, type PlanSetup, type Workout } from "@/lib/gym/plans";
import type { ExerciseHistory } from "@/lib/gym/progress";
import type { OtherPlan, PlanId } from "@/lib/gym/schedule";
import type { Units } from "@/lib/gym/units";

export type PanelPlan = {
  id: PlanId;
  level: PlanSetup["level"];
  days: number[];
  /** The person's other running plans, for the advice about rest */
  others: OtherPlan[];
  /** Null when they haven't started this plan */
  mine: { rowId: string; next: number | null; done: number[]; dueToday: boolean; nextOn: DateStr } | null;
};

type PanelsProps = {
  plans: PanelPlan[];
  setup: Pick<PlanSetup, "figure" | "gear">;
  units: Units;
  today: DateStr;
  history: ExerciseHistory[];
  children: React.ReactNode;
};

type Panels = {
  show: (plan: PlanId, number: number) => void;
  play: (plan: PlanId, number: number) => void;
  /** Plans whose next workout was started today and not finished */
  unfinished: PlanId[];
};
const PanelsContext = createContext<Panels | null>(null);

const parts = [
  { id: "warm-up", name: "Warm-up" },
  { id: "main", name: "Workout" },
  { id: "stretch", name: "Stretch" },
] as const;

const noSubscription = () => () => {};

/**
 * Holds the workout panel and the guided workout for everything inside it, so both open over the page and closing
 * them leaves you where you were. Links from other pages: `/gym?workout=chest` and `/gym?start=chest` (the next one).
 */
export function WorkoutPanels({ plans, setup, units, today, history, children }: PanelsProps) {
  const [chosen, setChosen] = useState<{ plan: PlanId; number: number } | null>(null);
  const [view, setView] = useState<"panel" | "player" | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  /** Stopping halfway goes back to the panel when it was started there */
  const [fromPanel, setFromPanel] = useState(false);

  // The same answers always give the same workouts, so the browser can work them out itself.
  const workoutsOf = (plan: PanelPlan) => planWorkouts(getPlan(plan.id)!, { ...setup, level: plan.level }, plan.days);
  const find = (id: PlanId, number: number) => {
    const plan = plans.find((item) => item.id === id);
    const workout = plan && workoutsOf(plan)[number - 1];
    return workout ? { plan, workout } : null;
  };
  const saved = ({ plan, workout }: { plan: PanelPlan; workout: Workout }) =>
    plan.mine && readSession(plan.mine.rowId, workout, today);

  const unfinished = useSyncExternalStore(
    noSubscription,
    () =>
      plans
        .filter((plan) => {
          const next = plan.mine?.next && find(plan.id, plan.mine.next);
          return next && saved(next);
        })
        .map((plan) => plan.id)
        .join(" "),
    () => "",
  );

  const show = (plan: PlanId, number: number) => {
    setChosen({ plan, number });
    setView("panel");
  };
  const play = (id: PlanId, number: number, { again = false, panel = false } = {}) => {
    const found = find(id, number);
    if (!found?.plan.mine) return;
    setChosen({ plan: id, number });
    setSession((!again && saved(found)) || newSession(found.workout, today, history));
    setFromPanel(panel);
    setView("player");
  };

  const openFromLink = useEffectEvent(() => {
    const url = new URL(window.location.href);
    const start = url.searchParams.get("start");
    const id = start ?? url.searchParams.get("workout");
    if (!id) return;
    // Reloading or coming back later shouldn't open it again.
    url.searchParams.delete("start");
    url.searchParams.delete("workout");
    window.history.replaceState(null, "", url);
    const plan = plans.find((item) => item.id === id);
    if (plan?.mine?.next) (start ? play : show)(plan.id, plan.mine.next);
  });
  useEffect(() => {
    const timer = setTimeout(() => openFromLink());
    return () => {
      clearTimeout(timer);
      // Next.js keeps a page you leave in memory; come back to the page, not to an old panel.
      setView(null);
    };
  }, []);

  const open = chosen && find(chosen.plan, chosen.number);
  return (
    <PanelsContext value={{ show, play, unfinished: unfinished.split(" ") as PlanId[] }}>
      {children}
      <Dialog open={view === "panel" && open !== null} onOpenChange={(next) => !next && setView(null)}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:duration-200 max-sm:data-open:slide-in-from-bottom max-sm:data-closed:slide-out-to-bottom sm:max-w-lg">
          {open && (
            <Panel
              {...open}
              figure={setup.figure}
              units={units}
              history={history}
              halfDone={Boolean(saved(open))}
              onPlay={(again) => play(open.plan.id, open.workout.number, { again, panel: true })}
              onShow={(number) => show(open.plan.id, number)}
            />
          )}
        </DialogContent>
      </Dialog>
      {open?.plan.mine && session && (
        <WorkoutPlayer
          open={view === "player"}
          session={session}
          planId={open.plan.id}
          planName={getPlan(open.plan.id)!.name}
          planRowId={open.plan.mine.rowId}
          workout={open.workout}
          total={workoutsOf(open.plan).length}
          figure={setup.figure}
          units={units}
          history={history}
          onClose={(finished) => setView(fromPanel && !finished ? "panel" : null)}
        />
      )}
    </PanelsContext>
  );
}

/** What a workout asks: its exercises, and the button to start it. */
function Panel({
  plan,
  workout,
  figure,
  units,
  history,
  halfDone,
  onPlay,
  onShow,
}: {
  plan: PanelPlan;
  workout: Workout;
  figure: PlanSetup["figure"];
  units: Units;
  history: ExerciseHistory[];
  halfDone: boolean;
  onPlay: (again: boolean) => void;
  onShow: (number: number) => void;
}) {
  const { mine } = plan;
  const { name } = getPlan(plan.id)!;
  const done = mine?.done.includes(workout.number) ?? false;
  const next = mine?.next === workout.number;
  const early = next && !mine?.dueToday;

  return (
    <>
      <div className="border-b px-5 pt-5 pr-12 pb-4 sm:px-6 sm:pt-6">
        <p className="text-sm text-muted-foreground">
          {name} · week {workout.week} · workout {workout.number}
        </p>
        <DialogTitle className="mt-1.5 text-xl font-semibold tracking-tight">{workout.title}</DialogTitle>
        <DialogDescription className="mt-1.5">
          {getLevel(plan.level).name} · about {workout.minutes} minutes · {plural(workout.items.length, "exercise")}
        </DialogDescription>
        {done && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary">
            <CircleCheck className="size-4" />
            You&apos;ve done this workout
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 sm:px-4">
        {parts.map(({ id, name: part }) => {
          const items = workout.items.filter((item) => item.part === id);
          if (items.length === 0) return null;
          return (
            <section key={id}>
              <h3 className="px-2 text-sm font-medium text-muted-foreground">{part}</h3>
              <ul className="mt-1.5">
                {items.map((item) => (
                  <li key={item.exercise.id}>
                    <ExerciseDialog
                      exercise={item.exercise}
                      figure={figure}
                      history={history.find((entry) => entry.exercise === item.exercise.id)}
                      units={units}
                      trigger={
                        <button
                          type="button"
                          className="flex w-full items-center gap-4 rounded-lg p-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                        />
                      }
                    >
                      <span className="block h-16 w-20 shrink-0 rounded-lg bg-secondary p-1">
                        <ExerciseFigure motion={item.exercise.motion} figure={figure} still />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{item.exercise.name}</span>
                        <span className="block text-muted-foreground">
                          {item.sets > 1 && `${item.sets} sets · `}
                          {describeAmount(item)}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </ExerciseDialog>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="space-y-3 border-t bg-muted/40 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
        {early && mine && !halfDone && (
          <p className="text-pretty text-muted-foreground">
            Planned for {formatDay(mine.nextOn, { weekday: "long" })}. You can do it earlier, but rest helps your muscles.
          </p>
        )}
        {!mine ? (
          <StartPlanDialog plan={{ id: plan.id, name }} others={plan.others} value={{ level: plan.level, days: plan.days }} className="w-full" />
        ) : done || next ? (
          <div className="flex gap-2">
            <Button size="lg" className="h-11 flex-1" onClick={() => onPlay(false)}>
              <Play data-icon="inline-start" />
              {halfDone ? "Continue workout" : done ? "Do it again" : early ? "Start anyway" : "Start workout"}
            </Button>
            {halfDone && (
              <Button size="lg" variant="outline" className="h-11 px-4" onClick={() => onPlay(true)}>
                Start over
              </Button>
            )}
          </div>
        ) : (
          mine.next && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted-foreground">Opens after workout {mine.next}.</p>
              <Button size="lg" variant="outline" className="h-10 px-4" onClick={() => onShow(mine.next!)}>
                See workout {mine.next}
              </Button>
            </div>
          )
        )}
      </div>
    </>
  );
}

function usePanels() {
  const panels = use(PanelsContext);
  if (!panels) throw new Error("This button only works inside <WorkoutPanels>");
  return panels;
}

type WorkoutButtonProps = Omit<React.ComponentProps<"button">, "onClick" | "type"> & { plan: PlanId; number: number };

/** Opens a workout's panel. */
export function WorkoutButton({ plan, number, ...props }: WorkoutButtonProps) {
  const { show } = usePanels();
  return <button type="button" aria-haspopup="dialog" onClick={() => show(plan, number)} {...props} />;
}

/** Starts the guided workout right away. */
export function StartWorkoutButton({ plan, number, className }: { plan: PlanId; number: number; className?: string }) {
  const { play, unfinished } = usePanels();
  return (
    <Button size="lg" className={className} onClick={() => play(plan, number)}>
      <Play data-icon="inline-start" />
      {unfinished.includes(plan) ? "Continue workout" : "Start workout"}
    </Button>
  );
}
