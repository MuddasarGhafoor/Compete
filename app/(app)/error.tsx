"use client";

import { ErrorContent } from "@/components/error-content";

/** Keeps the app's sidebar when one page fails. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorContent error={error} retry={retry} href="/today" label="Back to today" className="min-h-[60dvh]" />;
}
