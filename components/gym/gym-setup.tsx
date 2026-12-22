"use client";

import { useState, useTransition } from "react";
import { CircleAlert, Loader2, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { saveGymSetup } from "@/app/actions/gym";
import { ChoiceCard } from "@/components/app/choice-card";
import {
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
  FormSection,
  formDialogContent,
} from "@/components/app/form-dialog";
import { ExerciseFigure } from "@/components/gym/exercise-figure";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import type { LevelNumber } from "@/lib/gym/exercises/types";
import { fitnessCheck, getLevel, levels, suggestLevel } from "@/lib/gym/levels";
import type { PlanSetup } from "@/lib/gym/plans";
import type { Figure, Motion } from "@/lib/gym/rig";

type Draft = { figure: Figure | null; level: LevelNumber | null; gear: string[] };
type Gear = { id: string; name: string };
type Shared = {
  /** Shown on the boy and girl cards */
  motions: Record<Figure, Motion>;
  gearChoices: Gear[];
};

const figures: { id: Figure; name: string }[] = [
  { id: "boy", name: "Boy" },
  { id: "girl", name: "Girl" },
];

function useSetupForm(initial: Draft, onSaved?: () => void) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const { figure, level, gear } = draft;
    if (!figure) return setError("Choose who the plans are for: a boy or a girl.");
    if (!level) return setError("Choose a level, or take the short check.");
    setError(null);
    startTransition(async () => {
      const result = await saveGymSetup({ figure, level, gear });
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      onSaved?.();
    });
  };
  return { draft, setDraft, error, pending, save };
}

function SetupFields({
  draft,
  onChange,
  motions,
  gearChoices,
}: Shared & { draft: Draft; onChange: (draft: Draft) => void }) {
  const toggleGear = (id: string) =>
    onChange({ ...draft, gear: draft.gear.includes(id) ? draft.gear.filter((item) => item !== id) : [...draft.gear, id] });

  return (
    <>
      <FormSection label="Who is training?" hint="Changes the figures and the mix of exercises. Every exercise stays open to everyone.">
        <div className="grid max-w-md grid-cols-2 gap-3">
          {figures.map(({ id, name }) => (
            <ChoiceCard
              key={id}
              title={name}
              selected={draft.figure === id}
              onClick={() => onChange({ ...draft, figure: id })}
              className="items-stretch text-center"
            >
              <ExerciseFigure motion={motions[id]} figure={id} className="mb-1 h-28 sm:h-32" />
            </ChoiceCard>
          ))}
        </div>
      </FormSection>

      <FormSection label="What do you have at home?" hint="Your plans only use these. Leave all of them off to train with nothing.">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {gearChoices.map(({ id, name }) => (
            <ChoiceCard key={id} title={name} selected={draft.gear.includes(id)} onClick={() => toggleGear(id)} />
          ))}
        </div>
      </FormSection>

      <LevelField level={draft.level} onChange={(level) => onChange({ ...draft, level })} />
    </>
  );
}

/** The six levels, with a short check for people who aren't sure. */
function LevelField({ level, onChange }: { level: LevelNumber | null; onChange: (level: LevelNumber) => void }) {
  const [checking, setChecking] = useState(false);
  const [answers, setAnswers] = useState<Record<string, LevelNumber>>({});
  const suggested =
    Object.keys(answers).length === fitnessCheck.length ? suggestLevel(fitnessCheck.map(({ id }) => answers[id])) : null;

  const answer = (id: string, value: LevelNumber) => {
    const next = { ...answers, [id]: value };
    setAnswers(next);
    if (fitnessCheck.every((item) => next[item.id])) onChange(suggestLevel(fitnessCheck.map((item) => next[item.id])));
  };

  return (
    <FormSection
      label="Your level"
      hint="You can change it at any time."
      aside={
        <Button type="button" variant="outline" size="sm" onClick={() => setChecking(!checking)} aria-expanded={checking}>
          {checking ? "Hide the check" : "Not sure? Take the short check"}
        </Button>
      }
    >
      {checking && (
        <div className="space-y-4 rounded-lg border bg-muted/40 p-4">
          {fitnessCheck.map(({ id, question, answers: choices }) => (
            <div key={id} className="space-y-2">
              <p className="text-sm font-medium">{question}</p>
              <div className="flex flex-wrap gap-2">
                {choices.map((choice) => (
                  <Button
                    key={choice.label}
                    type="button"
                    size="sm"
                    variant={answers[id] === choice.level ? "default" : "outline"}
                    aria-pressed={answers[id] === choice.level}
                    onClick={() => answer(id, choice.level)}
                  >
                    {choice.label}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {suggested ? (
              <>
                We suggest <span className="font-medium text-foreground">{getLevel(suggested).name}</span>. It&apos;s selected
                below.
              </>
            ) : (
              "Answer all three to get a suggestion."
            )}
          </p>
        </div>
      )}
      <LevelCards level={level} onChange={onChange} />
    </FormSection>
  );
}

export function LevelCards({ level, onChange }: { level: number | null; onChange: (level: LevelNumber) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {levels.map(({ number, name, who }) => (
        <ChoiceCard key={number} title={`${number}. ${name}`} hint={who} selected={level === number} onClick={() => onChange(number)} />
      ))}
    </div>
  );
}

/** The first visit to the Gym page. */
export function GymSetupForm({ motions, gearChoices }: Shared) {
  const form = useSetupForm({ figure: null, level: null, gear: ["chair", "wall"] });
  return (
    <Card>
      <CardContent>
        <form onSubmit={form.save} className="space-y-8">
          <SetupFields draft={form.draft} onChange={form.setDraft} motions={motions} gearChoices={gearChoices} />
          {form.error && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{form.error}</AlertDescription>
            </Alert>
          )}
          <Button type="submit" size="lg" className="h-10 w-full px-5 sm:w-auto" disabled={form.pending}>
            {form.pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Show my plans
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GymSetupDialog({ setup, ...shared }: Shared & { setup: PlanSetup }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="lg" className="h-10 px-4" />}>
        <SlidersHorizontal data-icon="inline-start" />
        Gym setup
      </DialogTrigger>
      <DialogContent className={formDialogContent}>
        <SetupDialogForm setup={setup} onSaved={() => setOpen(false)} {...shared} />
      </DialogContent>
    </Dialog>
  );
}

/** Its own component, so every opening starts from the saved choices. */
function SetupDialogForm({ setup, onSaved, motions, gearChoices }: Shared & { setup: PlanSetup; onSaved: () => void }) {
  const form = useSetupForm(setup, onSaved);
  return (
    <form onSubmit={form.save} className="flex min-h-0 flex-1 flex-col">
      <FormDialogHeader title="Gym setup" description="Plans you've started keep their own level. You can change it on the plan's page." />
      <FormDialogBody>
        <SetupFields draft={form.draft} onChange={form.setDraft} motions={motions} gearChoices={gearChoices} />
      </FormDialogBody>
      <FormDialogFooter error={form.error} pending={form.pending} submitLabel="Save" />
    </form>
  );
}
