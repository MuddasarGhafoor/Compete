import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { usernameFrom } from "@/lib/validation";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = {
  title: "Pick a username",
};

/** Once, after someone's first sign-in with Google: it gives us a name, but no username. */
export default function WelcomePage() {
  return (
    <Suspense fallback={null}>
      <WelcomeContent />
    </Suspense>
  );
}

async function WelcomeContent() {
  const user = await requireUser();
  if (user.locked) redirect("/");
  if (user.username) redirect("/today");
  return <WelcomeForm name={user.name} username={await freeUsername(user.name, user.email)} />;
}

/** A username made from their name that nobody has yet: alex_morgan, alex_morgan2, ... */
async function freeUsername(name: string, email: string) {
  const base = usernameFrom(name) ?? usernameFrom(email.split("@")[0]) ?? "member";
  const rows = await prisma.user.findMany({ where: { username: { startsWith: base } }, select: { username: true } });
  const taken = new Set(rows.map((row) => row.username));
  let candidate = base;
  for (let number = 2; taken.has(candidate); number++) candidate = `${base}${number}`;
  return candidate;
}
