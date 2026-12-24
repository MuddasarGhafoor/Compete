"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveGymSetup } from "@/app/actions/gym";
import {
  FigureQuestion,
  GearQuestion,
  GoalQuestion,
  LevelQuestion,
  type SetupPictures,
} from "@/components/gym/setup-questions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { attempt } from "@/lib/attempt";
import type { LevelNumber } from "@/lib/gym/exercises/types";
import type { GoalId } from "@/lib/gym/goals";
import type { Figure } from "@/lib/gym/figure/types";

const steps = [
  { title: "Who is training?", hint: "The figures and your mix of exercises follow this." },
  { title: "What do you want most?", hint: "We'll suggest plans for it. You can do any of them." },
  { title: "What do you have at home?", hint: "Pick what you can use. Nothing at all is fine too." },
  { title: "How fit are you now?", hint: "Start a bit too easy rather than too hard. You can change it any time." },
];

/** The first visit: one question at a time. Picking an answer goes straight to the next one. */
export function GymWizard({ pictures }: { pictures: SetupPictures }) {
  const [step, setStep] = useState(0);
  const [figure, setFigure] = useState<Figure | null>(null);
  const [goal, setGoal] = useState<GoalId | null>(null);
  const [gear, setGear] = useState<string[]>(["chair", "wall"]);
  const [level, setLevel] = useState<LevelNumber | null>(null);
  const [pending, startTransition] = useTransition();
  const titleRef = useRef<HTMLHeadingElement>(null);

  const goTo = (next: number) => {
    setStep(next);
    // Screen readers and the keyboard continue at the new question.
    requestAnimationFrame(() => titleRef.current?.focus());
  };
  const finish = (picked: LevelNumber) => {
    setLevel(picked);
    if (!figure || !goal) return;
    startTransition(async () => {
      const result = await attempt(() => saveGymSetup({ figure, goal, gear, level: picked }));
      if (!result.ok) toast.error(result.error);
    });
  };

  const { title, hint } = steps[step];
  const canContinue = [figure !== null, goal !== null, true, false][step];

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="flex h-8 items-center justify-between text-sm text-muted-foreground">
            <span className="tabular-nums">
              Step {step + 1} of {steps.length}
            </span>
            {step > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => goTo(step - 1)} disabled={pending}>
                <ArrowLeft data-icon="inline-start" />
                Back
              </Button>
            )}
          </div>
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((item, index) => (
              <span
                key={item.title}
                className={`h-1 flex-1 rounded-full transition-colors ${index <= step ? "bg-primary" : "bg-muted"}`}
              />
            ))}
          </div>
          <div>
            <h2 ref={titleRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none sm:text-2xl">
              {title}
            </h2>
            <p className="mt-1 text-pretty text-muted-foreground">{hint}</p>
          </div>
        </div>

        <div key={step} className="animate-in duration-200 fade-in-0 slide-in-from-right-2 motion-reduce:animate-none">
          {step === 0 && (
            <FigureQuestion
              value={figure}
              pictures={pictures}
              onPick={(value) => {
                setFigure(value);
                goTo(1);
              }}
            />
          )}
          {step === 1 && (
            <GoalQuestion
              value={goal}
              figure={figure ?? "boy"}
              pictures={pictures}
              onPick={(value) => {
                setGoal(value);
                goTo(2);
              }}
            />
          )}
          {step === 2 && <GearQuestion value={gear} onChange={setGear} />}
          {step === 3 && (
            <fieldset disabled={pending}>
              <LevelQuestion value={level} onPick={finish} />
            </fieldset>
          )}
        </div>

        {pending && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" />
            Making your plan
          </p>
        )}
        {canContinue && (
          <Button type="button" size="lg" className="h-11 w-full px-6 sm:w-auto" onClick={() => goTo(step + 1)}>
            {step === 2 && gear.length === 0 ? "Continue without equipment" : "Continue"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
