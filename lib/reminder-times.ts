/**
 * Times for the daily reminder, in minutes after midnight: every half hour from 5:00 AM to
 * 11:00 PM. Not later, because the schedule can run a little late and the day would be over.
 */
export const REMINDER_TIMES = Array.from({ length: 37 }, (_, index) => 5 * 60 + index * 30);

export function isReminderTime(value: unknown): value is number {
  return REMINDER_TIMES.includes(value as number);
}

/** 1200 -> "8:00 PM" */
export function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
