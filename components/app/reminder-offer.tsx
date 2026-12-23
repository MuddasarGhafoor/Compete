"use client";

import { useState, useTransition } from "react";
import { Bell, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { closeReminderOffer } from "@/app/actions/reminders";
import { useReminderDevice, type ReminderUser } from "@/components/app/use-reminder-device";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { attempt } from "@/lib/attempt";

/** Offers reminders once, on the Today page. Hidden where the browser can't show notifications. */
export function ReminderOffer({ user }: { user: ReminderUser }) {
  const { browser, pending, turnOn } = useReminderDevice(user, []);
  const [closed, setClosed] = useState(false);
  const [, startTransition] = useTransition();

  if (closed || !browser || browser.support === "no" || browser.permission === "denied") return null;

  const close = () => {
    setClosed(true);
    startTransition(async () => {
      const result = await attempt(() => closeReminderOffer());
      if (!result.ok) toast.error(result.error);
    });
  };

  return (
    <Card size="sm">
      <CardContent className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Bell className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Want a reminder in the evening?</p>
          <p className="text-sm text-pretty text-muted-foreground">
            {browser.support === "home-screen"
              ? "First add Compete to your Home Screen: in Safari, tap Share, then Add to Home Screen. Open it from there and sign in."
              : "At 8:00 PM, Compete can tell you what's left for the day. You can change the time in Settings."}
          </p>
          {browser.support === "yes" && (
            <Button className="mt-3" disabled={pending} onClick={turnOn}>
              {pending && <Loader2 className="animate-spin" data-icon="inline-start" />}
              Turn on reminders
            </Button>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={close} aria-label="Close and don't show again">
          <X />
        </Button>
      </CardContent>
    </Card>
  );
}
