"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { CircleAlert, MailCheck } from "lucide-react";
import { resendCode, verifyEmail, type ResendState, type VerifyEmailState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";

/** Seconds before another code can be asked for. */
const WAIT = 30;

export function VerifyEmailForm({ email }: { email: string }) {
  const [code, setCode] = useState("");
  const [state, formAction, pending] = useActionState<VerifyEmailState, FormData>(async (prev, formData) => {
    const result = await verifyEmail(prev, formData);
    // Only a wrong code gets here (a right one opens the app): empty the boxes for the next try.
    setCode("");
    return result;
  }, {});
  const form = useRef<HTMLFormElement>(null);

  return (
    <div className="w-full">
      <MailCheck className="size-8 text-primary" />
      <h1 className="mt-4 font-display text-3xl font-medium tracking-tight">Check your email</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We sent a 6-digit code to <span className="font-medium break-all text-foreground">{email}</span>. It works for 15
        minutes.
      </p>

      <form ref={form} action={formAction} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="code">Code</Label>
          <InputOTP
            id="code"
            name="code"
            maxLength={6}
            pattern="^[0-9]*$"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            // A code copied as "123 456" works too.
            pasteTransformer={(text) => text.replace(/\D/g, "")}
            value={code}
            onChange={setCode}
            onComplete={() => form.current?.requestSubmit()}
            readOnly={pending}
          >
            <InputOTPGroup className="gap-1 sm:gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="size-11 rounded-lg border text-lg first:rounded-lg last:rounded-lg sm:size-12"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>
        {state.error && (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <SubmitButton pendingText="Checking…">Verify</SubmitButton>
      </form>

      <Resend />
      <p className="mt-2 text-sm text-muted-foreground">
        Wrong address?{" "}
        <Link href="/sign-up" className="font-medium text-primary hover:underline">
          Use a different email
        </Link>
      </p>
    </div>
  );
}

function Resend() {
  const [state, formAction, pending] = useActionState<ResendState>(resendCode, {});
  const [now, setNow] = useState(0);
  const left = state.sentAt ? Math.min(WAIT, Math.ceil((state.sentAt - now) / 1000) + WAIT) : 0;
  const waiting = left > 0;

  useEffect(() => {
    if (!state.sentAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.sentAt]);

  return (
    <div className="mt-6 text-sm text-muted-foreground">
      <form action={formAction} className="flex flex-wrap items-center gap-x-1">
        No email? Look in your spam folder, or
        <Button type="submit" variant="link" disabled={pending || waiting} className="h-auto p-0">
          {pending ? "sending…" : waiting ? `send another in ${left}s` : "send a new code"}
        </Button>
      </form>
      <p role="status" className="mt-1 empty:hidden">
        {state.error ?? (waiting ? "A new code is on its way. Only the newest one works." : "")}
      </p>
    </div>
  );
}
