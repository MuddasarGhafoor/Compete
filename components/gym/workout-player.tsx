"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, CircleCheckBig, Loader2, Minus, Pause, Play, Plus, SkipBack, SkipForward, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { finishWorkout } from "@/app/actions/gym";
import { ExerciseSteps, resultText } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { plural } from "@/lib/format";
import { describeAmount, type WorkoutItem } from "@/lib/gym/plans";
import type { ExerciseHistory } from "@/lib/gym/progress";
import type { Figure } from "@/lib/gym/rig";
import { formatWeight, fromKg, toKg, type Units } from "@/lib/gym/units";

/** One thing to do: a set, or one side of a timed set. `rest` comes after it. */
type Step = { item: number; set: number; side: 0 | 1 | 2; rest: number };

function toSteps(items: WorkoutItem[]): Step[] {
  return items.flatMap(({ exercise, sets, rest }, item) =>
    Array.from({ length: sets }, (_, index) => index + 1).flatMap((set): Step[] =>
      exercise.eachSide && exercise.unit === "seconds"
        ? [
            { item, set, side: 1, rest: 5 },
            { item, set, side: 2, rest },
          ]
        : [{ item, set, side: 0, rest }],
    ),
  );
}

/** Saved in the browser after every set, so closing the page doesn't lose the workout. */
type Saved = {
  id: string;
  today: string;
  step: number;
  seconds: number;
  /** What was really done in each step (times or seconds); 0 = skipped */
  log: number[];
  /** Kilograms per exercise, for dumbbells */
  weights: Record<string, number>;
};

/** The sets someone did of each exercise. Both sides of a timed set make one result: the shorter side. */
function toResults(items: WorkoutItem[], steps: Step[], { log, weights }: Pick<Saved, "log" | "weights">) {
  return items.flatMap(({ exercise, sets }, item) => {
    const done = Array.from({ length: sets }, (_, index) => {
      const values = steps.flatMap((step, at) => (step.item === item && step.set === index + 1 && log[at] ? [log[at]] : []));
      return values.length > 0 ? Math.min(...values) : 0;
    }).filter(Boolean);
    return done.length > 0 ? [{ exercise: exercise.id, sets: done, weight: weights[exercise.id] ?? null }] : [];
  });
}

const noSubscription = () => () => {};
function readSaved(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeSaved(key: string, value: Saved | null) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Private windows may refuse; the workout still works.
  }
}
function parseSaved(raw: string | null, today: string, steps: number): Saved | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Saved;
    return saved.today === today && saved.step > 0 && saved.step < steps && Array.isArray(saved.log) && saved.weights ? saved : null;
  } catch {
    return null;
  }
}

type WorkoutPlayerProps = {
  planId: string;
  planName: string;
  /** Changes when the plan is started again, so an old half-done workout isn't picked up */
  planRowId: string;
  number: number;
  /** Workouts in the whole plan */
  total: number;
  title: string;
  items: WorkoutItem[];
  figure: Figure;
  today: string;
  units: Units;
  /** Earlier results of the exercises in this workout */
  history: ExerciseHistory[];
  /** Came here with the Start button on the Gym page: open right away */
  autoStart: boolean;
  label: string;
};

export function WorkoutPlayer(props: WorkoutPlayerProps) {
  const { planRowId, number, items, today, history, autoStart, label } = props;
  const key = `compete-gym-${planRowId}-${number}`;
  const [session, setSession] = useState<Saved | null>(null);
  const [open, setOpen] = useState(false);
  const raw = useSyncExternalStore(noSubscription, () => readSaved(key), () => null);
  const saved = parseSaved(raw, today, toSteps(items).length);

  const start = (from: Saved | null) => {
    const weights = Object.fromEntries(history.flatMap((item) => (item.lastWeight ? [[item.exercise, item.lastWeight]] : [])));
    setSession(from ?? { id: crypto.randomUUID(), today, step: 0, seconds: 0, log: [], weights });
    setOpen(true);
  };

  const startFromLink = useEffectEvent(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("start")) return;
    // Reloading or coming back later shouldn't start it again.
    url.searchParams.delete("start");
    window.history.replaceState(null, "", url);
    start(parseSaved(readSaved(key), today, toSteps(items).length));
  });
  useEffect(() => {
    if (!autoStart) return;
    const timer = setTimeout(() => startFromLink());
    return () => clearTimeout(timer);
  }, [autoStart]);

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="lg" className="h-11 px-6" onClick={() => start(saved)}>
          <Play data-icon="inline-start" />
          {saved ? "Continue workout" : label}
        </Button>
        {saved && (
          <Button size="lg" variant="outline" className="h-11 px-4" onClick={() => start(null)}>
            Start over
          </Button>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none bg-background p-0 ring-0 sm:max-w-none"
        >
          {session && <Player key={session.id} {...props} storageKey={key} from={session} onClose={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Player({
  planId,
  planName,
  number,
  total,
  title,
  items,
  figure,
  today,
  units,
  history,
  storageKey,
  from,
  onClose,
}: WorkoutPlayerProps & { storageKey: string; from: Saved; onClose: () => void }) {
  const steps = toSteps(items);
  const [index, setIndex] = useState(from.step);
  // Every workout begins with a few seconds to get ready.
  const [phase, setPhase] = useState<"rest" | "work" | "done">("rest");
  const [paused, setPaused] = useState(false);
  const [log, setLog] = useState<number[]>(from.log);
  const [weights, setWeights] = useState(from.weights);
  /** Changed count of the set on screen; null = as planned */
  const [count, setCount] = useState<number | null>(null);
  // Saving loads the page's data again; "better than before" must compare with before.
  const [before] = useState(history);
  const [result, setResult] = useState<"saving" | "saved" | "failed">("saving");
  const [minutes, setMinutes] = useState(0);
  const [, startTransition] = useTransition();
  const seconds = useRef(from.seconds);

  useEffect(() => {
    if (paused || phase === "done") return;
    let last = performance.now();
    const add = () => {
      const now = performance.now();
      seconds.current += (now - last) / 1000;
      last = now;
    };
    const timer = setInterval(add, 1000);
    return () => {
      add();
      clearInterval(timer);
    };
  }, [paused, phase]);
  useScreenOn(phase !== "done");

  const step = steps[index];
  const item = items[step.item];
  const { exercise } = item;
  const previousRest = index === from.step ? 10 : steps[index - 1].rest;
  // Did fewer (or more) in the last set? Then that's the better guess for this one.
  const lastSet = index > 0 && steps[index - 1].item === step.item ? log[index - 1] : 0;
  const reps = count ?? (lastSet || item.amount);

  const save = (finished: number[]) => {
    setResult("saving");
    startTransition(async () => {
      try {
        const answer = await finishWorkout({
          id: from.id,
          plan: planId,
          number,
          seconds: Math.round(seconds.current),
          results: toResults(items, steps, { log: finished, weights }),
        });
        if (!answer.ok) toast.error(answer.error);
        else writeSaved(storageKey, null);
        setResult(answer.ok ? "saved" : "failed");
      } catch {
        toast.error("No connection. Try again.");
        setResult("failed");
      }
    });
  };

  const goTo = (next: number, finished: number[]) => {
    setLog(finished);
    setCount(null);
    setPaused(false);
    if (next >= steps.length) {
      setPhase("done");
      setMinutes(Math.max(1, Math.round(seconds.current / 60)));
      if (finished.some(Boolean)) save(finished);
      return;
    }
    setIndex(next);
    setPhase("rest");
    writeSaved(storageKey, { id: from.id, today, step: next, seconds: Math.round(seconds.current), log: finished, weights });
  };
  const finishStep = (value: number) => {
    navigator.vibrate?.(150);
    const next = Array.from({ length: Math.max(log.length, index + 1) }, (_, at) => log[at] ?? 0);
    next[index] = value;
    goTo(index + 1, next);
  };
  const skipExercise = () => {
    const next = steps.findIndex((other) => other.item > step.item);
    goTo(next === -1 ? steps.length : next, log);
  };
  const goBack = () => goTo(Math.max(0, index - 1), log);

  if (phase === "done") {
    const results = toResults(items, steps, { log, weights });
    const nothing = results.length === 0;
    const bests = results.flatMap(({ exercise: id, sets }) => {
      const old = before.find((entry) => entry.exercise === id);
      const { exercise } = items.find((entry) => entry.exercise.id === id)!;
      const top = Math.max(...sets);
      return old && top > old.best && exercise.area !== "stretch" ? [{ exercise, top, old: old.best }] : [];
    });
    return (
      <div className="m-auto flex w-full max-w-md flex-col items-center px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
          <CircleCheckBig className="size-7" />
        </span>
        <DialogTitle className="mt-5 font-display text-3xl">{nothing ? "Nothing done yet" : result === "failed" ? "Not saved yet" : number === total ? "Plan finished" : "Workout done"}</DialogTitle>
        <DialogDescription className="mt-2 text-base">
          {nothing
            ? "You skipped every exercise, so this workout doesn't count."
            : `${planName}: ${plural(results.length, "exercise")} in ${plural(minutes, "minute")}. ${number === total ? `That was all ${total} workouts.` : `${number} of ${total} workouts done.`}`}
        </DialogDescription>
        {bests.length > 0 && (
          <section className="mt-6 w-full rounded-xl border bg-card p-4 text-left">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <TrendingUp className="size-4 text-warm" />
              {plural(bests.length, "new personal best")}
            </h3>
            <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto text-sm">
              {bests.map(({ exercise, top, old }) => (
                <li key={exercise.id} className="flex justify-between gap-4">
                  <span className="min-w-0 truncate">{exercise.name}</span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-semibold">{resultText(exercise, top)}</span>
                    <span className="text-muted-foreground"> (was {old})</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!nothing && result === "failed" && (
          <Button size="lg" className="mt-8 h-10 px-5" onClick={() => save(log)}>
            Save again
          </Button>
        )}
        {(nothing || result !== "failed") && (
          <Button
            size="lg"
            className="mt-8 h-10 px-5"
            disabled={!nothing && result === "saving"}
            onClick={onClose}
            {...(!nothing && result === "saved" && { render: <Link href="/gym" />, nativeButton: false })}
          >
            {!nothing && result === "saving" && <Loader2 className="animate-spin" data-icon="inline-start" />}
            {nothing ? "Close" : result === "saving" ? "Saving" : "Finish"}
          </Button>
        )}
      </div>
    );
  }

  const resting = phase === "rest";
  const partName = { "warm-up": "Warm-up", main: "Workout", stretch: "Stretch" }[item.part];
  const details = [
    item.sets > 1 && `Set ${step.set} of ${item.sets}`,
    step.side > 0 ? `${item.amount} seconds, ${step.side === 1 ? "first side" : "other side"}` : describeAmount(item),
  ].filter(Boolean);

  return (
    <>
      <div className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="min-w-0">
            <DialogTitle className="truncate text-sm">
              Workout {number}: {title}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {partName} · exercise {step.item + 1} of {items.length}
            </DialogDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Stop for now (your place is kept)">
            <X />
          </Button>
        </div>
        <div
          className="h-1 bg-muted"
          role="progressbar"
          aria-label="Workout progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={index}
        >
          <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(index / steps.length) * 100}%` }} />
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-5 px-4 py-5 sm:px-6 md:grid-cols-2 md:content-center md:gap-10">
        <div className="rounded-xl bg-secondary p-4">
          <ExerciseFigure
            key={exercise.id}
            motion={exercise.motion}
            figure={figure}
            label={exercise.name}
            paused={paused}
            mirrored={step.side === 2}
            className="mx-auto h-[30dvh] min-h-44 md:h-96"
          />
        </div>

        <div className="flex flex-col justify-center gap-5">
          <div className="text-center md:text-left">
            {resting && (
              <p className="text-sm font-medium text-primary">
                {index === from.step ? "Get ready" : step.side === 2 ? "Switch sides" : "Rest"}
                <span className="text-muted-foreground"> · next up</span>
              </p>
            )}
            <h3 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">{exercise.name}</h3>
            <p className="mt-1 text-muted-foreground">{details.join(" · ")}</p>
          </div>

          {resting ? (
            <Countdown key={`rest-${index}`} seconds={previousRest} paused={paused} onDone={() => setPhase("work")}>
              {(addTime) => (
                <div className="flex justify-center gap-2 md:justify-start">
                  <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => addTime(15)}>
                    +15 seconds
                  </Button>
                  <Button size="lg" className="h-11 px-5" onClick={() => setPhase("work")}>
                    Start now
                  </Button>
                </div>
              )}
            </Countdown>
          ) : exercise.unit === "seconds" ? (
            <Countdown key={`work-${index}`} seconds={item.amount} paused={paused} onDone={finishStep}>
              {(addTime, passed) => (
                <div className="flex flex-wrap justify-center gap-2 md:justify-start">
                  <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => addTime(10)}>
                    +10 seconds
                  </Button>
                  <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => setPaused(!paused)}>
                    {paused ? <Play data-icon="inline-start" /> : <Pause data-icon="inline-start" />}
                    {paused ? "Continue" : "Pause"}
                  </Button>
                  <Button size="lg" className="h-11 px-5" onClick={() => finishStep(Math.max(1, passed))}>
                    <Check data-icon="inline-start" />
                    Done
                  </Button>
                </div>
              )}
            </Countdown>
          ) : (
            <div className="space-y-5 text-center md:text-left">
              <div>
                <div className="flex items-center justify-center gap-4 md:justify-start">
                  <Button variant="outline" size="icon-lg" className="size-11 rounded-full" aria-label="One less" disabled={reps <= 1} onClick={() => setCount(reps - 1)}>
                    <Minus />
                  </Button>
                  <p className="min-w-24 text-center text-6xl font-semibold tracking-tight tabular-nums" aria-live="polite">
                    {reps}
                  </p>
                  <Button variant="outline" size="icon-lg" className="size-11 rounded-full" aria-label="One more" disabled={reps >= 300} onClick={() => setCount(reps + 1)}>
                    <Plus />
                  </Button>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {reps === item.amount
                    ? `times${exercise.eachSide ? " each side" : ""}. Did more or fewer? Change the number.`
                    : `times${exercise.eachSide ? " each side" : ""}, planned: ${item.amount}`}
                </p>
              </div>
              <Button size="lg" className="h-11 w-full px-8 sm:w-auto" onClick={() => finishStep(reps)}>
                <Check data-icon="inline-start" />
                {step.set < item.sets ? "Set done" : "Done"}
              </Button>
            </div>
          )}

          {exercise.gear === "dumbbells" && (
            <WeightStepper
              value={weights[exercise.id] ?? null}
              units={units}
              onChange={(weight) => setWeights({ ...weights, [exercise.id]: weight })}
            />
          )}

          <ExerciseSteps steps={exercise.steps} />

          <div className="flex justify-between border-t pt-3">
            <Button variant="ghost" onClick={goBack} disabled={index === 0}>
              <SkipBack data-icon="inline-start" />
              Back
            </Button>
            <Button variant="ghost" onClick={skipExercise}>
              Skip exercise
              <SkipForward data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/** The dumbbell weight, remembered for the next workout. */
function WeightStepper({ value, units, onChange }: { value: number | null; units: Units; onChange: (kg: number) => void }) {
  const shown = value === null ? null : fromKg(value, units);
  const step = units === "kg" && (shown ?? 0) < 5 ? 0.5 : 1;
  const set = (next: number) => onChange(toKg(Math.min(units === "kg" ? 100 : 220, Math.max(step, next)), units));
  if (shown === null) {
    return (
      <Button variant="outline" size="lg" className="self-center md:self-start" onClick={() => set(units === "kg" ? 2 : 5)}>
        <Plus data-icon="inline-start" />
        Add your dumbbell weight
      </Button>
    );
  }
  return (
    <div className="flex items-center justify-center gap-2 text-sm md:justify-start">
      <span className="mr-1 text-muted-foreground">Dumbbell</span>
      <Button variant="outline" size="icon" aria-label="Lighter" disabled={shown <= step} onClick={() => set(shown - step)}>
        <Minus />
      </Button>
      <span className="min-w-16 text-center font-semibold tabular-nums" aria-live="polite">
        {formatWeight(value!, units)}
      </span>
      <Button variant="outline" size="icon" aria-label="Heavier" onClick={() => set(shown + step)}>
        <Plus />
      </Button>
    </div>
  );
}

/** Counts down by the clock (not by ticks), so a slow phone doesn't make a set longer. */
function Countdown({
  seconds,
  paused,
  onDone,
  children,
}: {
  seconds: number;
  paused: boolean;
  onDone: (passed: number) => void;
  /** Gets a way to add time and the seconds done so far */
  children: (addTime: (seconds: number) => void, passed: number) => React.ReactNode;
}) {
  const [left, setLeft] = useState(seconds * 1000);
  const [length, setLength] = useState(seconds);
  const over = left <= 0;
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    if (paused || over) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const passed = now - last;
      last = now;
      setLeft((value) => value - passed);
    }, 100);
    return () => clearInterval(timer);
  }, [paused, over]);

  useEffect(() => {
    if (over) finish(length);
  }, [over, length]);

  const whole = Math.max(0, Math.ceil(left / 1000));
  return (
    <div className="space-y-5 text-center md:text-left">
      <p role="timer" className="text-6xl font-semibold tracking-tight tabular-nums">
        {Math.floor(whole / 60)}:{String(whole % 60).padStart(2, "0")}
      </p>
      {children(
        (more) => {
          setLeft(left + more * 1000);
          setLength(length + more);
        },
        Math.round(length - Math.max(0, left) / 1000),
      )}
    </div>
  );
}

/** Keeps the phone's screen from switching off during a workout, where the browser can do that. */
function useScreenOn(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Not allowed (for example with a low battery)
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);
}
