"use client";

import { useState, useTransition } from "react";
import { EllipsisVertical, Gauge, Loader2, LogOut, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { changeGymPlanLevel, leaveGymPlan, startGymPlan } from "@/app/actions/gym";
import { FormDialogBody, FormDialogFooter, FormDialogHeader, formDialogContent } from "@/components/app/form-dialog";
import { LevelCards } from "@/components/gym/gym-setup";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ActionResult } from "@/lib/validation";

function useAction() {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return void toast.error(result.error);
      toast.success(result.message);
      onDone?.();
    });
  return { pending, run };
}

export function StartPlanButton({ planId, level, label }: { planId: string; level: number; label: string }) {
  const { pending, run } = useAction();
  return (
    <Button size="lg" className="h-10 px-4" disabled={pending} onClick={() => run(() => startGymPlan(planId, level))}>
      {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Play data-icon="inline-start" />}
      {label}
    </Button>
  );
}

/** Change level, start again, leave. */
export function PlanMenu({ planId, planName, level }: { planId: string; planName: string; level: number }) {
  const [dialog, setDialog] = useState<"level" | "restart" | "leave" | null>(null);
  const { pending, run } = useAction();
  const close = () => setDialog(null);
  const leaving = dialog === "leave";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon-lg" className="size-10" aria-label="Plan options" />}>
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => setDialog("level")}>
            <Gauge />
            Change level
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDialog("restart")}>
            <RotateCcw />
            Start again
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setDialog("leave")}>
            <LogOut />
            Leave plan
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={dialog === "level"} onOpenChange={(open) => !open && close()}>
        <DialogContent className={formDialogContent}>
          <LevelForm level={level} pending={pending} onSave={(next) => run(() => changeGymPlanLevel(planId, next), close)} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog === "restart" || leaving} onOpenChange={(open) => !open && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{leaving ? `Leave ${planName}?` : `Start ${planName} again?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {leaving ? "Your place in this plan is lost." : "You go back to day 1."} The workouts you finished still count in
              your totals.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant={leaving ? "destructive" : "default"}
              disabled={pending}
              onClick={() => run(() => (leaving ? leaveGymPlan(planId) : startGymPlan(planId, level)), close)}
            >
              {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
              {leaving ? "Leave plan" : "Start again"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function LevelForm({ level, pending, onSave }: { level: number; pending: boolean; onSave: (level: number) => void }) {
  const [choice, setChoice] = useState(level);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(choice);
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormDialogHeader title="Change level" description="You keep the days you've done. The rest of the plan changes to the new level." />
      <FormDialogBody>
        <LevelCards level={choice} onChange={setChoice} />
      </FormDialogBody>
      <FormDialogFooter error={null} pending={pending} submitLabel="Save" />
    </form>
  );
}
