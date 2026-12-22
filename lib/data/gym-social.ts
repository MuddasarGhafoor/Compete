import "server-only";
import type { Viewer } from "@/lib/data/core";
import type { PersonRef } from "@/lib/data/social";
import { addDays, fromDbDate, type DateStr } from "@/lib/dates";
import { getPlan } from "@/lib/gym/plans";
import { prisma } from "@/lib/prisma";

/* What friends see of each other's gym. Everything here respects "Share with friends" in the gym settings. */

export type FriendWorkout = {
  id: string;
  person: PersonRef;
  name: string;
  minutes: number;
  /** The person's local day */
  date: DateStr;
  at: Date;
  /** Their Workout habit, so the feed doesn't show the same thing twice */
  habitId: string | null;
};

/** Friends' finished workouts from the last three days, newest first. */
export async function getFriendWorkouts(viewer: Viewer): Promise<FriendWorkout[]> {
  const me = viewer.id;
  const rows = await prisma.$queryRaw<
    (PersonRef & { workoutId: string; plan: string; seconds: number; date: Date; createdAt: Date; habitId: string | null })[]
  >`
    select w.id as "workoutId", w.plan, w.seconds, w.date, w."createdAt", g."habitId", u.id, u.name, u.username, u.timezone
    from gym_workout w
    join gym_profile g on g."userId" = w."userId" and g."shareWorkouts"
    join "user" u on u.id = w."userId"
    where w.date >= ${addDays(viewer.today, -3)}::date and w."userId" in (
      select case when "requesterId" = ${me} then "addresseeId" else "requesterId" end
      from friendship where status = 'ACCEPTED' and ${me} in ("requesterId", "addresseeId"))
    order by w."createdAt" desc limit 8`;
  return rows.map(({ workoutId, plan, seconds, date, createdAt, habitId, ...person }) => ({
    id: workoutId,
    person,
    name: getPlan(plan)?.name ?? "Workout",
    minutes: Math.max(1, Math.round(seconds / 60)),
    date: fromDbDate(date),
    at: createdAt,
    habitId,
  }));
}

export type GymStanding = {
  person: PersonRef & { isYou: boolean };
  done: number;
  planned: number;
  minutes: number;
  /** Share of the planned workouts, 0-100; null when nothing was planned */
  score: number | null;
  /** The same for the week before */
  previousScore: number | null;
};

/** The share of planned workouts someone did. Extra workouts don't push it over 100%. */
export const gymScore = (done: number, planned: number): number | null =>
  planned > 0 ? Math.min(100, Math.round((done / planned) * 100)) : done > 0 ? 100 : null;

/**
 * Weekly gym standings of the viewer and the friends who share their workouts. Ranked by the share
 * of planned workouts; minutes decide a tie. Repeating the same workout in a week counts once.
 */
export async function getGymStandings(viewer: Viewer, week: DateStr): Promise<GymStanding[]> {
  const me = viewer.id;
  const before = addDays(week, -7);
  const after = addDays(week, 7);
  const [people, workouts] = await Promise.all([
    prisma.$queryRaw<(PersonRef & { planned: number | null; plannedBefore: number | null; now: number | null })[]>`
      select u.id, u.name, u.username, u.timezone,
        (select planned from gym_week k where k."userId" = u.id and k.week = ${week}::date) as planned,
        (select planned from gym_week k where k."userId" = u.id and k.week = ${before}::date) as "plannedBefore",
        (select sum(cardinality(p.days))::int from gym_plan p
          where p."userId" = u.id and p."createdAt" < ${week}::date
            and not exists (select 1 from gym_workout f where f."gymPlanId" = p.id and f."finishedPlan")) as now
      from gym_profile g join "user" u on u.id = g."userId"
      where u.id = ${me} or (g."shareWorkouts" and u.id in (
        select case when "requesterId" = ${me} then "addresseeId" else "requesterId" end
        from friendship where status = 'ACCEPTED' and ${me} in ("requesterId", "addresseeId")))`,
    prisma.$queryRaw<{ userId: string; week: Date; done: number; seconds: number }[]>`
      select w."userId", date_trunc('week', w.date::timestamp)::date as week,
        count(distinct (w.plan, w.number))::int as done, sum(w.seconds)::int as seconds
      from gym_workout w
      where w.date >= ${before}::date and w.date < ${after}::date and (w."userId" = ${me} or w."userId" in (
        select case when "requesterId" = ${me} then "addresseeId" else "requesterId" end
        from friendship where status = 'ACCEPTED' and ${me} in ("requesterId", "addresseeId")))
      group by 1, 2`,
  ]);

  return people
    .map(({ planned, plannedBefore, now, ...person }): GymStanding => {
      const find = (day: DateStr) => workouts.find((row) => row.userId === person.id && fromDbDate(row.week) === day);
      const mine = find(week);
      const done = mine?.done ?? 0;
      // Nobody opened a plan or trained yet this week: their plans' weekdays still count.
      const target = planned ?? now ?? 0;
      return {
        person: { ...person, isYou: person.id === me },
        done,
        planned: target,
        minutes: Math.round((mine?.seconds ?? 0) / 60),
        score: gymScore(done, target),
        previousScore: gymScore(find(before)?.done ?? 0, plannedBefore ?? 0),
      };
    })
    .filter((entry) => entry.score !== null)
    .sort((a, b) => b.score! - a.score! || b.minutes - a.minutes || a.person.name.localeCompare(b.person.name));
}

