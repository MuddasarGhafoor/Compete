import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getPendingEmail } from "@/lib/unfinished-sign-ups";
import { VerifyEmailForm } from "./verify-email-form";

export const metadata: Metadata = {
  title: "Check your email",
};

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}

async function VerifyEmailContent() {
  const pending = await getPendingEmail();
  if (!pending) redirect("/sign-up");
  return <VerifyEmailForm email={pending.email} />;
}
