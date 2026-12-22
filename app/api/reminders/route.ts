import { createHash, timingSafeEqual } from "node:crypto";
import { runReminders } from "@/lib/reminders";

/** Seconds a run may take on the host */
export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Sends the reminders that are due. Called every 15 minutes by a schedule, which proves itself with
 * `Authorization: Bearer <CRON_SECRET>`. In development, `pnpm reminders` does the calling.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }
  return Response.json(await runReminders());
}
