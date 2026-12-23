"use client";

import { useState, useTransition } from "react";
import { Loader2, Lock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteBodyWeight, saveBodyWeight } from "@/app/actions/gym";
import { WeightChart } from "@/components/charts/weight-chart";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { attempt } from "@/lib/attempt";
import { formatDay, type DateStr } from "@/lib/dates";
import { fromKg, type Units } from "@/lib/gym/units";
import type { ActionResult } from "@/lib/validation";

/** Body weight over the last year. Never shown to anyone else, and never judged. */
export function BodyWeightCard({
  today,
  units,
  weights,
}: {
  today: DateStr;
  units: Units;
  /** Oldest first, in kilograms */
  weights: { date: DateStr; weight: number }[];
}) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const last = weights.at(-1);
  const first = weights[0];
  const change = last && first ? Math.round((fromKg(last.weight, units) - fromKg(first.weight, units)) * 10) / 10 : 0;

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await attempt(action);
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      setText("");
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Body weight</CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <Lock className="size-3.5" />
          Only you can see this
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {last && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="mr-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {fromKg(last.weight, units)} {units}
              </span>
              {last.date === today ? "today" : formatDay(last.date, { month: "short", day: "numeric" })}
              {weights.length > 1 && ` · ${change > 0 ? "+" : ""}${change} ${units} since ${formatDay(first.date, { month: "short", day: "numeric" })}`}
            </p>
            <AlertDialog>
              <AlertDialogTrigger
                render={<Button variant="ghost" size="icon" aria-label="Remove the last entry" title="Remove the last entry" disabled={pending} />}
              >
                <Trash2 />
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove this entry?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {fromKg(last.weight, units)} {units} from {formatDay(last.date, { month: "long", day: "numeric" })}. You can only add a
                    weight for today, so an older one can&apos;t be put back.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={() => run(() => deleteBodyWeight(last.date))}>
                    Remove
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
        {weights.length > 1 && <WeightChart units={units} data={weights.map((row) => ({ date: row.date, weight: fromKg(row.weight, units) }))} />}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => saveBodyWeight(Number(text.replace(",", "."))));
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Input
              value={text}
              onChange={(event) => setText(event.target.value)}
              inputMode="decimal"
              placeholder={last?.date === today ? "Correct today's weight" : "Weight today"}
              aria-label={`Your weight today in ${units === "kg" ? "kilograms" : "pounds"}`}
              className="h-10 pr-10"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm text-muted-foreground">{units}</span>
          </div>
          <Button type="submit" size="lg" className="h-10 px-5" disabled={pending || !text.trim()}>
            {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
