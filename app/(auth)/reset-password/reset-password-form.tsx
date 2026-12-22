"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CircleAlert } from "lucide-react";
import { resetPassword, type ResetPasswordState } from "@/app/actions/auth";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<ResetPasswordState, FormData>(resetPassword, {});

  if (!token || state.expired) {
    return (
      <div className="w-full">
        <h1 className="font-display text-3xl font-medium tracking-tight">This link has expired</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Reset links work once, for one hour. Ask for a new one and use the latest email.
        </p>
        <Link href="/forgot-password" className={cn(buttonVariants({ size: "lg" }), "mt-6 h-10 w-full")}>
          Send a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-medium tracking-tight">Choose a new password</h1>
        <p className="text-sm text-muted-foreground">You&apos;ll be signed out on your other devices.</p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            required
            minLength={8}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Repeat the new password</Label>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required minLength={8} />
        </div>
        {state.error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <SubmitButton pendingText="Saving…">Save new password</SubmitButton>
      </form>
    </div>
  );
}
