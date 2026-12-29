import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

/*
 * Someone who signs up with an email has to enter the code we send there before the account opens.
 * Until then the account is "unfinished": anyone could have typed that email. So:
 *   - A new sign-up, or a Google sign-in, with the same email replaces it. Otherwise a stranger could
 *     sign up with your email first, and you would end up verifying an account with their password.
 *   - The code only counts in the browser that signed up: a cookie remembers which account it was.
 */

const COOKIE = "compete_verify";
const DAY = 24 * 60 * 60;

/** Deletes the unfinished sign-up for this email, and any others left for over a day (frees usernames). */
export async function removeUnfinishedSignUps(email: string) {
  await prisma.user.deleteMany({
    where: {
      emailVerified: false,
      OR: [{ email }, { createdAt: { lt: new Date(Date.now() - DAY * 1000) } }],
      // An unfinished account can't have these. Just in case: never delete one that was used.
      sessions: { none: {} },
      habits: { none: {} },
      gymProfile: null,
    },
  });
}

export type PendingEmail = { id: string; email: string };

export async function setPendingEmail(pending: PendingEmail) {
  (await cookies()).set(COOKIE, JSON.stringify(pending), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_URL?.startsWith("http://"),
    path: "/",
    maxAge: DAY,
  });
}

export async function getPendingEmail(): Promise<PendingEmail | null> {
  try {
    const value = JSON.parse((await cookies()).get(COOKIE)?.value ?? "") as Partial<PendingEmail>;
    return typeof value.id === "string" && typeof value.email === "string" ? { id: value.id, email: value.email } : null;
  } catch (error) {
    // Only a missing or broken cookie; let Next.js's own signals through.
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function clearPendingEmail() {
  (await cookies()).delete(COOKIE);
}
