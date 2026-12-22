"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Check, CircleCheckBig, Loader2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { toast } from "sonner";
import { finishWorkout } from "@/app/actions/gym";
import { ExerciseSteps } from "@/components/gym/exercise-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { plural } from "@/lib/format";
import { describeAmount, type WorkoutItem } from "@/lib/gym/plans";
import type { Figure } from "@/lib/gym/rig";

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
type Saved = { id: string; today: string; step: number; seconds: number; done: number[] };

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
    return saved.today === today && saved.step > 0 && saved.step < steps && Array.isArray(saved.done) ? saved : null;
  } catch {
    return null;
  }
}

type WorkoutPlayerProps = {
  planId: string;
  planName: string;
  /** Changes when the plan is started again, so an old half-done workout isn't picked up */
  planRowId: string;
  day: number;
  title: string;
  items: WorkoutItem[];
  figure: Figure;
  today: string;
  label: string;
};

export function WorkoutPlayer(props: WorkoutPlayerProps) {
  const { planRowId, day, items, today, label } = props;
  const key = `compete-gym-${planRowId}-${day}`;
  const [session, setSession] = useState<Saved | null>(null);
  const [open, setOpen] = useState(false);
  const raw = useSyncExternalStore(noSubscription, () => readSaved(key), () => null);
  const saved = parseSaved(raw, today, toSteps(items).length);

  const start = (from: Saved | null) => {
    setSession(from ?? { id: crypto.randomUUID(), today, step: 0, seconds: 0, done: [] });
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="lg" className="h-10 px-5" onClick={() => start(saved)}>
          <Play data-icon="inline-start" />
          {saved ? "Continue workout" : label}
        </Button>
        {saved && (
          <Button size="lg" variant="outline" className="h-10 px-4" onClick={() => start(null)}>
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
  day,
  title,
  items,
  figure,
  today,
  storageKey,
  from,
  onClose,
}: WorkoutPlayerProps & { storageKey: string; from: Saved; onClose: () => void }) {
  const steps = toSteps(items);
  const [index, setIndex] = useState(from.step);
  // Every workout begins with a few seconds to get ready.
  const [phase, setPhase] = useState<"rest" | "work" | "done">("rest");
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState<number[]>(from.done);
  const [result, setResult] = useState<"saving" | "saved" | "failed">("saving");
  const [total, setTotal] = useState(0);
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

  const save = (finished: number[]) => {
    setResult("saving");
    startTransition(async () => {
      try {
        const answer = await finishWorkout({
          id: from.id,
          plan: planId,
          day,
          seconds: Math.round(seconds.current),
          exercises: finished.length,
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
    setDone(finished);
    setPaused(false);
    if (next >= steps.length) {
      setPhase("done");
      setTotal(Math.max(1, Math.round(seconds.current / 60)));
      if (finished.length > 0) save(finished);
      return;
    }
    setIndex(next);
    setPhase("rest");
    writeSaved(storageKey, { id: from.id, today, step: next, seconds: Math.round(seconds.current), done: finished });
  };
  const finishStep = () => {
    navigator.vibrate?.(150);
    goTo(index + 1, done.includes(step.item) ? done : [...done, step.item]);
  };
  const skipExercise = () => {
    const next = steps.findIndex((other) => other.item > step.item);
    goTo(next === -1 ? steps.length : next, done);
  };
  const goBack = () => goTo(Math.max(0, index - 1), done);

  if (phase === "done") {
    const nothing = done.length === 0;
    return (
      <div className="m-auto flex w-full max-w-md flex-col items-center px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
          <CircleCheckBig className="size-7" />
        </span>
        <DialogTitle className="mt-5 font-display text-3xl">{nothing ? "Nothing done yet" : result === "failed" ? "Not saved yet" : `Day ${day} done`}</DialogTitle>
        <DialogDescription className="mt-2 text-base">
          {nothing
            ? "You skipped every exercise, so this workout doesn't count."
            : `${planName}: ${plural(done.length, "exercise")} in ${plural(total, "minute")}.`}
        </DialogDescription>
        {!nothing && result === "failed" && (
          <Button size="lg" className="mt-8 h-10 px-5" onClick={() => save(done)}>
            Save again
          </Button>
        )}
        {(nothing || result !== "failed") && (
          <Button
            size="lg"
            className="mt-8 h-10 px-5"
            disabled={!nothing && result === "saving"}
            onClick={nothing ? onClose : undefined}
            {...(!nothing && result === "saved" && { render: <Link href={`/gym/${planId}`} />, nativeButton: false })}
          >
            {!nothing && result === "saving" && <Loader2 className="animate-spin" data-icon="inline-start" />}
            {nothing ? "Close" : result === "saving" ? "Saving" : "Back to the plan"}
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
              Day {day}: {title}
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
              {() => (
                <div className="flex justify-center gap-2 md:justify-start">
                  <Button variant="outline" size="lg" className="h-11 px-5" onClick={() => setPaused(!paused)}>
                    {paused ? <Play data-icon="inline-start" /> : <Pause data-icon="inline-start" />}
                    {paused ? "Continue" : "Pause"}
                  </Button>
                  <Button size="lg" className="h-11 px-5" onClick={finishStep}>
                    <Check data-icon="inline-start" />
                    Done
                  </Button>
                </div>
              )}
            </Countdown>
          ) : (
            <div className="space-y-5 text-center md:text-left">
              <p className="text-6xl font-semibold tracking-tight tabular-nums">
                {item.amount}
                <span className="ml-2 text-xl font-medium text-muted-foreground">
                  times{exercise.eachSide && " each side"}
                </span>
              </p>
              <Button size="lg" className="h-11 w-full px-8 sm:w-auto" onClick={finishStep}>
                <Check data-icon="inline-start" />
                {step.set < item.sets ? "Set done" : "Done"}
              </Button>
            </div>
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

/** Counts down by the clock (not by ticks), so a slow phone doesn't make a set longer. */
function Countdown({
  seconds,
  paused,
  onDone,
  children,
}: {
  seconds: number;
  paused: boolean;
  onDone: () => void;
  children: (addTime: (seconds: number) => void) => React.ReactNode;
}) {
  const [left, setLeft] = useState(seconds * 1000);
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
    if (over) finish();
  }, [over]);

  const whole = Math.max(0, Math.ceil(left / 1000));
  return (
    <div className="space-y-5 text-center md:text-left">
      <p role="timer" className="text-6xl font-semibold tracking-tight tabular-nums">
        {Math.floor(whole / 60)}:{String(whole % 60).padStart(2, "0")}
      </p>
      {children((more) => setLeft((value) => value + more * 1000))}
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
