"use client";

import { useActionState, useEffect, useRef } from "react";
import { CircleAlert } from "lucide-react";
import { finishWelcome, signOut, type AuthFormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WelcomeForm({ name, username }: { name: string; username: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(finishWelcome, {});
  const timezone = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (timezone.current) timezone.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
  });

  return (
    <div className="w-full">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-medium tracking-tight">One last thing</h1>
        <p className="text-sm text-muted-foreground">Pick a username. Friends find you by it, and you can change it later.</p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={50}
            defaultValue={state.fields?.name ?? name}
            className="h-10"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              minLength={3}
              maxLength={21}
              pattern="@?[A-Za-z0-9_]{3,20}"
              title="3–20 characters: letters, numbers and underscores"
              defaultValue={state.fields?.username ?? username}
              className="h-10 pl-7"
            />
          </div>
          <p className="text-xs text-muted-foreground">3–20 characters: letters, numbers and underscores.</p>
        </div>
        {/* Filled in by the browser so "today" uses your timezone. */}
        <input ref={timezone} type="hidden" name="timezone" />
        {state.error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <SubmitButton pendingText="Saving…">Continue</SubmitButton>
      </form>

      <form action={signOut} className="mt-6 text-sm text-muted-foreground">
        Not you?{" "}
        <Button type="submit" variant="link" className="h-auto p-0">
          Sign out
        </Button>
      </form>
    </div>
  );
}
