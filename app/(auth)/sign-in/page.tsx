import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleCheck, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
      <AuthForm mode="sign-in" />
    </>
  );
}

/** Explains how the visitor got here: too many wrong PINs, or a password they just changed. */
async function SignInNotice({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { reason } = await searchParams;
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
        Too many wrong PIN attempts, so you were signed out. Sign in again with your email and password.
      </AlertDescription>
    </Alert>
  );
}
