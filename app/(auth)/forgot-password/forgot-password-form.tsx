"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CircleAlert, MailCheck } from "lucide-react";
import { requestPasswordReset, type ForgotPasswordState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<ForgotPasswordState, FormData>(requestPasswordReset, {});

  if (state.sent) {
    return (
      <div className="w-full" role="status">
        <MailCheck className="size-8 text-primary" />
        <h1 className="mt-4 font-display text-3xl font-medium tracking-tight">Check your email</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          If <span className="font-medium break-all text-foreground">{state.email}</span> has a Compete account, a
          link to choose a new password is on its way. It works for one hour.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">Nothing there after a few minutes? Look in your spam folder.</p>
        <BackToSignIn />
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-medium tracking-tight">Forgot your password?</h1>
        <p className="text-sm text-muted-foreground">
          Enter the email you signed up with and we&apos;ll send you a link to choose a new one.
        </p>
      </div>

      <form action={formAction} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            defaultValue={state.email}
            className="h-10"
          />
        </div>
        {state.error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <SubmitButton pendingText="Sending…">Send the link</SubmitButton>
      </form>
      <BackToSignIn />
    </div>
  );
}

function BackToSignIn() {
  return (
    <p className="mt-6 text-sm">
      <Link href="/sign-in" className="font-medium text-primary hover:underline">
        Back to sign in
      </Link>
    </p>
  );
}
