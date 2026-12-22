import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Award, CalendarCheck, Clock, Dumbbell, Flame, Timer, TrendingUp } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PageSkeleton } from "@/components/app/require-session";
import { StatCard } from "@/components/app/stat-card";
import { GymChart, type GymWeekPoint } from "@/components/charts/gym-chart";
import { BodyWeightCard } from "@/components/gym/body-weight-card";
import { GymCalendar } from "@/components/gym/gym-calendar";
import { GymHeader } from "@/components/gym/gym-header";
import { PersonalBests } from "@/components/gym/personal-bests";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer } from "@/lib/data/core";
import { getGymProgress } from "@/lib/data/gym";
import { addDays, formatDay, startOfWeek } from "@/lib/dates";
import { plural } from "@/lib/format";
import { bestWeekStreak, gymAchievements, weekStreak } from "@/lib/gym/progress";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Gym progress",
};

export default function GymProgressPage() {
  return (
    <div className="space-y-6">
      <GymHeader active="progress" />
      <Suspense fallback={<PageSkeleton />}>
        <ProgressContent />
      </Suspense>
    </div>
  );
}

async function ProgressContent() {
  const viewer = await getViewer();
  const { setup, plans, weeks, workouts, history, weights, plansFinished } = await getGymProgress(viewer);
  if (!setup) redirect("/gym");

  const monday = startOfWeek(viewer.today);
  const total = weeks.reduce((sum, week) => sum + week.workouts, 0);
  const minutes = Math.round(weeks.reduce((sum, week) => sum + week.seconds, 0) / 60);
  const best = bestWeekStreak(weeks);
  const badges = gymAchievements({ workouts: total, minutes, bestWeekStreak: best, plansFinished, history });
  const points = Array.from({ length: 12 }, (_, index): GymWeekPoint => {
    const week = addDays(monday, (index - 11) * 7);
    const row = weeks.find((item) => item.week === week);
    return {
      label: formatDay(week, { month: "short", day: "numeric" }),
      full: `Week of ${formatDay(week, { month: "long", day: "numeric" })}`,
      minutes: Math.round((row?.seconds ?? 0) / 60),
      workouts: row?.workouts ?? 0,
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Dumbbell} label="Workouts" value={total} hint="Since you started" tone="primary" />
        <StatCard icon={Timer} label="Time trained" value={duration(minutes)} hint="All workouts together" />
        <StatCard icon={Flame} label="Streak" value={plural(weekStreak(weeks, viewer.today), "week")} hint={`Best: ${plural(best, "week")}`} tone="warm" />
        <StatCard icon={TrendingUp} label="Improved" value={history.filter((item) => item.best > item.first).length} hint="Exercises better than the first time" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <GymCalendar
          today={viewer.today}
          plans={plans.map((item) => ({
            id: item.plan.id,
            name: item.plan.name,
            days: item.days,
            daysFrom: item.daysFrom,
            finished: !item.progress.next,
          }))}
          workouts={workouts.map(({ plan, name, date }) => ({ plan, name, date }))}
        />
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Minutes per week</CardTitle>
              <CardDescription>The last 12 weeks</CardDescription>
            </CardHeader>
            <CardContent>
              <GymChart data={points} />
            </CardContent>
          </Card>
          <BodyWeightCard today={viewer.today} units={setup.units} weights={weights} />
        </div>
      </div>

      <PersonalBests history={history} figure={setup.figure} units={setup.units} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Achievements</CardTitle>
            <CardDescription>
              {badges.filter((badge) => badge.earned).length} of {badges.length} earned
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {badges.map((badge) => (
                <li
                  key={badge.id}
                  className={cn("flex items-center gap-3 rounded-lg border p-3", !badge.earned && "border-dashed opacity-60")}
                >
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full",
                      badge.earned ? "bg-warm/20 text-warm" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Award className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {badge.title}
                      <span className="sr-only">{badge.earned ? " (earned)" : " (not earned yet)"}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{badge.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Last workouts</CardTitle>
          </CardHeader>
          <CardContent>
            {workouts.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="No workouts yet" description="Your finished workouts appear here." />
            ) : (
              <ul className="divide-y">
                {workouts.slice(0, 8).map((workout) => (
                  <li key={workout.id} className="flex items-center justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{workout.name}</p>
                      <p className="text-muted-foreground">
                        Workout {workout.number} · {plural(workout.exercises, "exercise")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p>{formatDay(workout.date, { weekday: "short", month: "short", day: "numeric" })}</p>
                      <p className="flex items-center justify-end gap-1 text-muted-foreground tabular-nums">
                        <Clock className="size-3.5" />
                        {Math.max(1, Math.round(workout.seconds / 60))} min
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** "45 min" or "3 h 20 min" */
const duration = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
