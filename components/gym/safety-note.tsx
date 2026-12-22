import { ShieldCheck } from "lucide-react";

export function SafetyNote() {
  return (
    <div className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-sm text-pretty text-muted-foreground">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
      <p>
        These plans follow common training advice: warm up first, rest between hard days and add a little each week. They
        aren&apos;t made by a certified trainer or a doctor. Stop if something hurts. If you&apos;re pregnant, injured or have a
        health condition, ask your doctor before you start.
      </p>
    </div>
  );
}
