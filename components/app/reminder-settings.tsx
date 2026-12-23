"use client";

import { useId, useOptimistic, useTransition } from "react";
import { Bell, BellOff, BellRing, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { sendTestReminder, updateReminders, type ReminderChoices } from "@/app/actions/reminders";
import { useReminderDevice, type ReminderUser } from "@/components/app/use-reminder-device";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { attempt } from "@/lib/attempt";
import { plural } from "@/lib/format";
import { formatMinutes, REMINDER_TIMES } from "@/lib/reminder-times";
import { cn } from "@/lib/utils";

type ReminderSettingsProps = {
  user: ReminderUser;
  choices: ReminderChoices;
  /** The push addresses of every device that has reminders on */
  endpoints: string[];
};

/** Turns notifications on for this device and chooses which ones to get (on every device). */
export function ReminderSettings({ user, choices, endpoints }: ReminderSettingsProps) {
  const { browser, isOn, pending, turnOn, turnOff } = useReminderDevice(user, endpoints);
  const [testing, startTest] = useTransition();
  const [, startSaving] = useTransition();
  const [shown, change] = useOptimistic(choices, (current, next: Partial<ReminderChoices>) => ({ ...current, ...next }));

  const save = (next: Partial<ReminderChoices>) =>
    startSaving(async () => {
      change(next);
      const result = await attempt(() => updateReminders(next));
      if (!result.ok) toast.error(result.error);
    });

  const others = endpoints.length - (isOn ? 1 : 0);
  const canTurnOn = browser?.support === "yes" && browser.permission !== "denied";
  const status = isOn
    ? { icon: BellRing, title: "On for this device", text: "Notifications arrive even when Compete is closed." }
    : browser?.support === "home-screen"
      ? {
          icon: Bell,
          title: "Add Compete to your Home Screen first",
          text: "In Safari, tap Share, then Add to Home Screen. Open Compete from there, sign in and turn reminders on.",
        }
      : browser?.support === "no"
        ? { icon: BellOff, title: "Not available here", text: "This browser doesn't support notifications. Try another one." }
        : browser?.permission === "denied"
          ? {
              icon: BellOff,
              title: "Blocked in your browser",
              text: "Allow notifications for this site in your browser's settings, then reload this page.",
            }
          : { icon: Bell, title: "Off for this device", text: "Turn them on and your browser will ask for permission." };

  return (
    <>
      <div className="space-y-4 py-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground",
              isOn && "bg-primary/10 text-primary",
            )}
          >
            <status.icon className="size-4" />
          </span>
          <div>
            <p className="text-sm font-medium">{browser ? status.title : "Checking this device"}</p>
            <p className="text-sm text-pretty text-muted-foreground">
              {browser ? status.text : "One moment."}
              {others > 0 && ` Also on for ${plural(others, "other device")}.`}
            </p>
          </div>
        </div>
        {(isOn || canTurnOn) && (
          <div className="flex flex-wrap gap-2 sm:pl-12">
            {isOn ? (
              <>
                <Button
                  variant="outline"
                  size="lg"
                  disabled={testing || pending}
                  onClick={() =>
                    startTest(async () => {
                      const result = await attempt(() => sendTestReminder());
                      if (result.ok) toast.success(result.message);
                      else toast.error(result.error);
                    })
                  }
                >
                  {testing ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                  Send a test
                </Button>
                <Button variant="ghost" size="lg" disabled={pending} onClick={turnOff}>
                  <BellOff data-icon="inline-start" />
                  Turn off
                </Button>
              </>
            ) : (
              <Button size="lg" disabled={pending} onClick={turnOn}>
                {pending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Bell data-icon="inline-start" />}
                Turn on reminders
              </Button>
            )}
          </div>
        )}
      </div>

      <Choice
        title="Daily reminder"
        description="What's left to do today. Nothing is sent once you're done."
        checked={shown.daily}
        disabled={endpoints.length === 0}
        onChange={(daily) => save({ daily })}
      >
        <Select
          value={shown.dailyMinutes}
          onValueChange={(next) => next !== null && save({ dailyMinutes: next })}
          disabled={endpoints.length === 0 || !shown.daily}
        >
          <SelectTrigger className="w-28" aria-label="Time of the daily reminder">
            <SelectValue>{(value: number) => formatMinutes(value)}</SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {REMINDER_TIMES.map((time) => (
              <SelectItem key={time} value={time}>
                {formatMinutes(time)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Choice>
      <Choice
        title="Workouts"
        description="Adds today's gym workout to the daily reminder."
        checked={shown.workouts}
        disabled={endpoints.length === 0 || !shown.daily}
        onChange={(workouts) => save({ workouts })}
      />
      <Choice
        title="Challenge check-ins"
        description="Adds unfinished challenges to the daily reminder."
        checked={shown.challengeCheckIns}
        disabled={endpoints.length === 0 || !shown.daily}
        onChange={(challengeCheckIns) => save({ challengeCheckIns })}
      />
      <Choice
        title="Friend requests"
        description="When someone sends you a request or accepts yours."
        checked={shown.friendRequests}
        disabled={endpoints.length === 0}
        onChange={(friendRequests) => save({ friendRequests })}
      />
      <Choice
        title="Challenge invites"
        description="When a friend invites you to a challenge."
        checked={shown.challengeInvites}
        disabled={endpoints.length === 0}
        onChange={(challengeInvites) => save({ challengeInvites })}
      />
      <Choice
        title="Weekly result"
        description="Monday at 9:00 AM: your place and score for last week."
        checked={shown.weeklyResult}
        disabled={endpoints.length === 0}
        onChange={(weeklyResult) => save({ weeklyResult })}
      />
    </>
  );
}

function Choice({
  title,
  description,
  checked,
  disabled,
  onChange,
  children,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
  /** Shown before the switch */
  children?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className={cn("min-w-0", disabled && "opacity-60")}>
        <Label htmlFor={id}>{title}</Label>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{description}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {children}
        <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
      </div>
    </div>
  );
}
