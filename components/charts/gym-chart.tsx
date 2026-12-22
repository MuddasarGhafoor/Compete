"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { plural } from "@/lib/format";

const config = { minutes: { label: "Minutes", color: "var(--chart-1)" } } satisfies ChartConfig;

export type GymWeekPoint = { label: string; full: string; minutes: number; workouts: number };

/** Minutes trained per week. */
export function GymChart({ data }: { data: GymWeekPoint[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-52 w-full">
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => payload?.[0]?.payload?.full}
              formatter={(value, _name, entry) => (
                <span className="font-medium tabular-nums">
                  {plural(Number(value), "minute")}, {plural(Number(entry.payload?.workouts ?? 0), "workout")}
                </span>
              )}
            />
          }
        />
        <Bar dataKey="minutes" fill="var(--color-minutes)" radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ChartContainer>
  );
}
