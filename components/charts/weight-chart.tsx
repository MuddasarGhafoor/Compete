"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatDay, toDbDate, type DateStr } from "@/lib/dates";
import type { Units } from "@/lib/gym/units";

const config = { weight: { label: "Weight", color: "var(--chart-1)" } } satisfies ChartConfig;
const short = (time: number) => formatDay(new Date(time).toISOString().slice(0, 10), { month: "short", day: "numeric" });

/** Body weight over time. The days keep their real distance, also when some weeks have no entry. */
export function WeightChart({ data, units }: { data: { date: DateStr; weight: number }[]; units: Units }) {
  const points = data.map((row) => ({ time: toDbDate(row.date).getTime(), weight: row.weight }));
  return (
    <ChartContainer config={config} className="aspect-auto h-44 w-full">
      <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickFormatter={short}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
        />
        <YAxis
          domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => (payload?.[0] ? short(payload[0].payload.time) : null)}
              formatter={(value) => (
                <span className="font-medium tabular-nums">
                  {String(value)} {units}
                </span>
              )}
            />
          }
        />
        <Line dataKey="weight" type="linear" stroke="var(--color-weight)" strokeWidth={2} dot={points.length < 25} activeDot={{ r: 4 }} />
      </LineChart>
    </ChartContainer>
  );
}
