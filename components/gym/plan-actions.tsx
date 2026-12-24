"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarDays, EllipsisVertical, Loader2, LogOut, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { changeGymPlan, leaveGymPlan, startGymPlan } from "@/app/actions/gym";
import { FormDialogBody, FormDialogFooter, FormDialogHeader, formDialogContent } from "@/components/app/form-dialog";
import { PlanFields, usePlanForm, type PlanFormProps, type PlanFormValue } from "@/components/gym/plan-form";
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
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { attempt } from "@/lib/attempt";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/validation";

type PlanProps = PlanFormProps & { value: PlanFormValue };

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await attempt(action);
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      onDone?.();
    });
  return { pending, error, setError, run };
}

/** The suggested first plan, right on the page: pick days, start. */
export function FirstPlanForm({ plan, others, value: initial }: PlanProps) {
  const [value, setValue] = usePlanForm(initial);
  const { pending, error, run } = useAction();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => startGymPlan(plan.id, value));
      }}
      className="space-y-6"
    >
      <PlanFields plan={plan} others={others} value={value} onChange={setValue} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-11 w-full px-6 sm:w-auto" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Play data-icon="inline-start" />}
        Start this plan
      </Button>
    </form>
  );
}

/** "Start" on a plan's page: asks for the days and the level first. */
export function StartPlanDialog({
  label = "Start this plan",
  again = false,
  className,
  ...props
}: PlanProps & { label?: string; again?: boolean; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="lg" className={cn("h-11 px-6", className)} />}>
        {again ? <RotateCcw data-icon="inline-start" /> : <Play data-icon="inline-start" />}
        {label}
      </DialogTrigger>
      <DialogContent className={formDialogContent}>
        <PlanDialogForm
          {...props}
          title={again ? `Do ${props.plan.name} again` : `Start ${props.plan.name}`}
          description={again ? "Pick your days, and a higher level if it was easy." : "When do you want to train?"}
          submitLabel={again ? "Start again" : "Start plan"}
          action={startGymPlan}
          onDone={() => {
            setOpen(false);
            router.push("/gym");
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function PlanDialogForm({
  plan,
  others,
  value: initial,
  title,
  description,
  submitLabel,
  action,
  onDone,
}: PlanProps & {
  title: string;
  description: string;
  submitLabel: string;
  action: (planId: string, value: PlanFormValue) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const [value, setValue] = usePlanForm(initial);
  const { pending, error, setError, run } = useAction();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => action(plan.id, value), onDone);
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <FormDialogHeader title={title} description={description} />
      <FormDialogBody>
        <PlanFields
          plan={plan}
          others={others}
          value={value}
          onChange={(next) => {
            setError(null);
            setValue(next);
          }}
        />
      </FormDialogBody>
      <FormDialogFooter error={error} pending={pending} submitLabel={submitLabel} />
    </form>
  );
}

/** Change days or level, start again, leave. */
export function PlanMenu(props: PlanProps) {
  const { plan, value } = props;
  const [dialog, setDialog] = useState<"edit" | "restart" | "leave" | null>(null);
  const { pending, run } = useAction();
  const close = () => setDialog(null);
  const leaving = dialog === "leave";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="outline" size="icon-lg" className="size-10 shrink-0" aria-label={`Options for ${plan.name}`} />}
        >
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => setDialog("edit")}>
            <CalendarDays />
            Change days or level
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

      <Dialog open={dialog === "edit"} onOpenChange={(open) => !open && close()}>
        <DialogContent className={formDialogContent}>
          <PlanDialogForm
            {...props}
            title={plan.name}
            description="The workouts you've done stay done."
            submitLabel="Save"
            action={changeGymPlan}
            onDone={close}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog === "restart" || leaving} onOpenChange={(open) => !open && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{leaving ? `Leave ${plan.name}?` : `Start ${plan.name} again?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {leaving ? "Your place in this plan is lost." : "You go back to the first workout."} Your finished workouts and
              personal bests stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant={leaving ? "destructive" : "default"}
              disabled={pending}
              onClick={() => run(() => (leaving ? leaveGymPlan(plan.id) : startGymPlan(plan.id, value)), close)}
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
