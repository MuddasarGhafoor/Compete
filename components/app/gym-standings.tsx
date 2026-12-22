import Link from "next/link";
import { ArrowDown, ArrowUp, Crown, Dumbbell, Minus } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { PersonAvatar } from "@/components/app/person-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { GymStanding } from "@/lib/data/gym-social";
import { formatPercent, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Who did the biggest share of their planned workouts this week. */
export function GymStandings({ standings, isLastWeek }: { standings: GymStanding[]; isLastWeek: boolean }) {
  const joined = standings.some((entry) => entry.person.isYou);
  return (
    <div className="space-y-4">
      {!joined && (
        <EmptyState
          icon={Dumbbell}
          title={isLastWeek ? "You had no workouts planned" : "Start a gym plan to join"}
          description="The gym ranking compares how many of your planned workouts you do, so three easy ones count as much as five hard ones."
        >
          <Link href="/gym" className={buttonVariants({ size: "lg" })}>
            Go to Gym
          </Link>
        </EmptyState>
      )}
      {standings.length > 0 && (
        <Card className="py-0">
          <ol className="divide-y">
            {standings.map((entry, position) => {
              const { person, score, previousScore } = entry;
              const change = previousScore === null ? null : score! - previousScore;
              return (
                <li key={person.id} className={cn("flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6", person.isYou && "bg-accent/60")}>
                  <span className="grid w-6 shrink-0 place-items-center text-sm font-semibold text-muted-foreground tabular-nums">
                    {position === 0 && entry.done > 0 ? <Crown className="size-4.5 text-warm" /> : position + 1}
                  </span>
                  <PersonAvatar name={person.name} isYou={person.isYou} />
                  <div className="min-w-0 flex-1">
                    {person.isYou || !person.username ? (
                      <p className="truncate font-medium">{person.isYou ? `${person.name} (you)` : person.name}</p>
                    ) : (
                      <Link href={`/friends/${person.username}`} className="block truncate font-medium hover:underline">
                        {person.name}
                      </Link>
                    )}
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {entry.done} of {plural(Math.max(entry.planned, entry.done), "workout")} · {entry.minutes} min
                    </p>
                  </div>
                  <div className="hidden w-16 justify-end sm:flex">
                    {change === null ? (
                      <span className="text-xs text-muted-foreground">–</span>
                    ) : (
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
                          change > 0 ? "text-primary" : change < 0 ? "text-destructive" : "text-muted-foreground",
                        )}
                        title={change === 0 ? "Same as the week before" : "Points of change from the week before"}
                      >
                        {change > 0 ? <ArrowUp className="size-3" /> : change < 0 ? <ArrowDown className="size-3" /> : <Minus className="size-3" />}
                        {change === 0 ? "Same" : Math.abs(change)}
                      </span>
                    )}
                  </div>
                  <span className="w-14 shrink-0 text-right text-lg font-semibold tabular-nums">{formatPercent(score)}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}
      <p className="text-sm text-pretty text-muted-foreground">
        Ranked by the share of planned workouts you do; minutes decide a tie. Friends who don&apos;t use the gym, or keep their
        workouts private, aren&apos;t shown.
      </p>
    </div>
  );
}
