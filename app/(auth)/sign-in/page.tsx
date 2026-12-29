import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleAlert, CircleCheck, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { showGoogle } from "@/lib/google";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <>
      <Suspense fallback={null}>
        <SignInNotice searchParams={props.searchParams} />
      </Suspense>
      <AuthForm mode="sign-in" google={showGoogle} />
    </>
  );
}

/** Why Google sign-in didn't work (the `error` Better Auth adds to the address). */
function googleError(code: string) {
  if (code === "access_denied") return "Google sign-in was cancelled.";
  if (code === "email_not_verified") {
    return "Google hasn't verified that email address, so it can't be used here. Sign up with email and password instead.";
  }
  return "Google sign-in didn't work. Please try again.";
}

/** Explains how the visitor got here: Google, too many wrong PINs, or a password they just changed. */
async function SignInNotice({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { reason, error } = await searchParams;
  if (typeof error === "string") {
    return (
      <Alert variant="destructive" className="mb-6">
        <CircleAlert />
        <AlertDescription>{googleError(error)}</AlertDescription>
      </Alert>
    );
  }
  if (reason === "reset") {
    return (
      <Alert className="mb-6">
        <CircleCheck />
        <AlertDescription>Your password is changed. Sign in with the new one.</AlertDescription>
      </Alert>
    );
  }
  if (reason !== "pin") return null;
  return (
    <Alert className="mb-6">
      <ShieldAlert />
      <AlertDescription>
        Too many wrong PIN attempts, so you were signed out. Sign in again to continue.
      </AlertDescription>
    </Alert>
  );
}
