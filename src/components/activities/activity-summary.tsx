"use client";

import type { Activity } from "@/lib/db";
import { formatDistance, formatDuration, formatElevation } from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { summarizeActivities } from "@/lib/stats";
import { Badge } from "@/components/ui/badge";

export function ActivitySummary({ activities }: { activities: Activity[] }) {
  const units = useUnits();
  const { count, distanceM, durationSec, elevationGainM } =
    summarizeActivities(activities);
  const hasDemo = activities.some((activity) => activity.source === "demo");

  const stats = [
    { label: "Activities", value: String(count) },
    { label: "Distance", value: formatDistance(distanceM, units) },
    { label: "Time", value: formatDuration(durationSec) },
    {
      label: "Elevation",
      value: formatElevation(elevationGainM, units),
    },
  ];

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {stat.label}
            </dt>
            <dd className="numeral mt-0.5 text-lg font-semibold tracking-tight">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
      {hasDemo && (
        <Badge variant="secondary" className="rounded-full">
          Demo data
        </Badge>
      )}
    </div>
  );
}