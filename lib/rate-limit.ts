import "server-only";
import { createHash } from "node:crypto";
import { APIError } from "better-auth/api";
import { prisma } from "@/lib/prisma";

/*
 * Limits on sign-in, sign-up and password forms. Better Auth's own limiter only covers its
 * /api/auth URLs, and our forms call it from Server Actions, so lib/auth.ts checks these
 * limits in a hook that runs for both. Counts live in the database because the app can run
 * on several servers at once. Keys are hashed: no emails or IP addresses are stored.
 */

const MINUTE = 60;

type Limit = { key: string; max: number; seconds: number };

const hash = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 32);
const signInKey = (email: string) => `sign-in:${hash(email)}`;

export const limits = {
  signIn: (email: string, ip: string): Limit[] => [
    // One person guessing one account
    { key: `${signInKey(email)}:${hash(ip)}`, max: 5, seconds: 15 * MINUTE },
    // One account, guessed from many places
    { key: signInKey(email), max: 30, seconds: 15 * MINUTE },
    // Many accounts from one place (high, because homes and campuses share one address)
    { key: `sign-in-ip:${hash(ip)}`, max: 60, seconds: 15 * MINUTE },
  ],
  // Per email too: every sign-up sends that address an email.
  signUp: (email: string, ip: string): Limit[] => [
    { key: `sign-up-email:${hash(email)}`, max: 5, seconds: 60 * MINUTE },
    { key: `sign-up:${hash(ip)}`, max: 20, seconds: 60 * MINUTE },
  ],
  sendCode: (email: string, ip: string): Limit[] => [
    { key: `code:${hash(email)}`, max: 8, seconds: 60 * MINUTE },
    { key: `code-ip:${hash(ip)}`, max: 40, seconds: 60 * MINUTE },
  ],
  verifyCode: (ip: string): Limit[] => [{ key: `code-try:${hash(ip)}`, max: 30, seconds: 15 * MINUTE }],
  requestReset: (email: string, ip: string): Limit[] => [
    { key: `reset-request:${hash(email)}`, max: 3, seconds: 60 * MINUTE },
    { key: `reset-request-ip:${hash(ip)}`, max: 20, seconds: 60 * MINUTE },
  ],
  resetPassword: (ip: string): Limit[] => [{ key: `reset:${hash(ip)}`, max: 20, seconds: 15 * MINUTE }],
  /** Changing the password or deleting the account: both ask for the current password. */
  confirmPassword: (userId: string): Limit[] => [{ key: `confirm:${hash(userId)}`, max: 5, seconds: 15 * MINUTE }],
};

/** Counts one try for a key and returns how many there were and when it starts over (one query). */
async function countTry({ key, seconds }: Limit) {
  // The first part removes other keys that ran out over a day ago, so the table stays small.
  const [row] = await prisma.$queryRaw<{ count: number; wait: number }[]>`
    with cleanup as (
      delete from rate_limit where "resetAt" < now() - interval '1 day' and key <> ${key}
    )
    insert into rate_limit as r (key, count, "resetAt")
    values (${key}, 1, now() + make_interval(secs => ${seconds}::int))
    on conflict (key) do update set
      count = case when r."resetAt" <= now() then 1 else r.count + 1 end,
      "resetAt" = case when r."resetAt" <= now() then excluded."resetAt" else r."resetAt" end
    returning count, ceil(extract(epoch from "resetAt" - now()))::int as wait`;
  return row;
}

/** Counts a try and throws a "too many tries" error once a limit is passed. */
export async function enforceLimits(list: Limit[]) {
  const results = await Promise.all(list.map(async (limit) => ({ limit, ...(await countTry(limit)) })));
  const waits = results.filter((result) => result.count > result.limit.max).map((result) => result.wait);
  if (waits.length === 0) return;

  const minutes = Math.max(1, Math.ceil(Math.max(...waits) / MINUTE));
  throw new APIError("TOO_MANY_REQUESTS", {
    message: `Too many tries. Wait ${minutes} ${minutes === 1 ? "minute" : "minutes"}, then try again.`,
  });
}

/** Forgets an account's wrong passwords (after signing in, or after a password reset). */
export async function clearSignInTries(email: string) {
  await prisma.rateLimit.deleteMany({ where: { key: { startsWith: signInKey(email) } } });
}

/** Forgets the wrong passwords typed in Settings (after a right one). */
export async function clearConfirmTries(userId: string) {
  await prisma.rateLimit.deleteMany({ where: { key: { in: limits.confirmPassword(userId).map((limit) => limit.key) } } });
}

/** Counts a notification caused by a person and says whether it may still be sent (at most `max` a day). */
export async function allowNotice(key: string, max: number): Promise<boolean> {
  const { count } = await countTry({ key: `notice:${hash(key)}`, max, seconds: 24 * 60 * MINUTE });
  return count <= max;
}
