"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { saveGymSetup, type SetupInput } from "@/app/actions/gym";
import { FormDialogBody, FormDialogFooter, FormDialogHeader, formDialogContent } from "@/components/app/form-dialog";
import { FigureQuestion, GearQuestion, GoalQuestion, LevelQuestion, type SetupPictures } from "@/components/gym/setup-questions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { attempt } from "@/lib/attempt";
import { joinWords } from "@/lib/format";
import { getGoal } from "@/lib/gym/goals";
import { getLevel } from "@/lib/gym/levels";
import type { Units } from "@/lib/gym/units";

type Setup = Required<SetupInput>;
type Question = "figure" | "goal" | "gear" | "level";

const questions: Record<Question, { title: string; hint: string }> = {
  figure: { title: "Who is training?", hint: "Changes the figures and the mix of exercises in your plans." },
  goal: { title: "What do you want most?", hint: "Changes the plans we suggest. Your running plans stay." },
  gear: { title: "What do you have at home?", hint: "Your plans only use what you pick here." },
  level: { title: "How fit are you now?", hint: "For new plans. Change a running plan's level in its own menu." },
};
const gearNames: Record<string, string> = { chair: "chair", wall: "wall", dumbbells: "dumbbells", bands: "bands" };
const unitItems: { value: Units; label: string }[] = [
  { value: "kg", label: "Kilograms (kg)" },
  { value: "lb", label: "Pounds (lb)" },
];

/** One row per answer; each opens only its own question. */
export function GymSettings({ setup, pictures }: { setup: Setup; pictures: SetupPictures }) {
  const [open, setOpen] = useState<Question | null>(null);
  const [gear, setGear] = useState(setup.gear);
  const [pending, startTransition] = useTransition();
  const [shown, change] = useOptimistic(setup, (current, next: SetupInput) => ({ ...current, ...next }));
  const unitsId = useId();

  const save = (next: SetupInput) =>
    startTransition(async () => {
      change(next);
      const result = await attempt(() => saveGymSetup(next));
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      setOpen(null);
    });
  const show = (question: Question) => {
    setGear(setup.gear);
    setOpen(question);
  };

  const rows: { id: Question; title: string; answer: string }[] = [
    { id: "figure", title: "Who is training", answer: shown.figure === "boy" ? "Boy" : "Girl" },
    { id: "goal", title: "Goal", answer: getGoal(shown.goal).name },
    { id: "gear", title: "At home", answer: shown.gear.length ? upperFirst(joinWords(shown.gear.map((id) => gearNames[id] ?? id))) : "No equipment" },
    { id: "level", title: "Level", answer: getLevel(shown.level).name },
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card className="py-0">
        <CardContent className="divide-y">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{row.title}</p>
                <p className="text-sm text-muted-foreground">{row.answer}</p>
              </div>
              <Button variant="outline" onClick={() => show(row.id)} aria-label={`Change: ${row.title}`}>
                Change
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="py-0">
        <CardContent className="divide-y">
          <SwitchRow
            title="Count workouts on Today"
            description="A Workout habit follows your plans' days. It's ticked off when you finish, and counts in your score and streak."
            checked={shown.trackHabit}
            onChange={(trackHabit) => save({ trackHabit })}
          />
          <SwitchRow
            title="Share with friends"
            description="Friends see that you trained, which plan and how long, and you join the gym leaderboard. Your results and body weight are never shared."
            checked={shown.shareWorkouts}
            onChange={(shareWorkouts) => save({ shareWorkouts })}
          />
          <div className="flex items-center justify-between gap-4 py-4">
            <div>
              <Label htmlFor={unitsId}>Weights in</Label>
              <p className="mt-1 text-sm text-muted-foreground">For dumbbells and body weight.</p>
            </div>
            <Select items={unitItems} value={shown.units} onValueChange={(units) => units && save({ units })}>
              <SelectTrigger id={unitsId} className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {unitItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        {open && (
          <DialogContent className={formDialogContent}>
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                save({ gear });
              }}
            >
              <FormDialogHeader title={questions[open].title} description={questions[open].hint} />
              <FormDialogBody>
                <fieldset disabled={pending}>
                  {open === "figure" && <FigureQuestion value={shown.figure} pictures={pictures} onPick={(figure) => save({ figure })} />}
                  {open === "goal" && (
                    <GoalQuestion value={shown.goal} figure={shown.figure} pictures={pictures} onPick={(goal) => save({ goal })} />
                  )}
                  {open === "gear" && <GearQuestion value={gear} onChange={setGear} />}
                  {open === "level" && <LevelQuestion value={shown.level} onPick={(level) => save({ level })} />}
                </fieldset>
                {pending && open !== "gear" && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="size-4 animate-spin" />
                    Saving
                  </p>
                )}
              </FormDialogBody>
              {open === "gear" && <FormDialogFooter error={null} pending={pending} submitLabel="Save" />}
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function SwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <Label htmlFor={id}>{title}</Label>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
