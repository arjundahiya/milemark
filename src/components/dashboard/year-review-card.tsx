"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { computeYearSummary } from "@/lib/year-review";
import { formatDistance, formatDuration } from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { renderYearCard, yearCardFileName } from "@/lib/share-card";
import { CardShareButton } from "@/components/activities/share-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function YearReviewCard() {
  const units = useUnits();
  const { data: activities, loading } = useLiveQuery(() =>
    db.activities.toArray()
  );
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const years = useMemo(() => {
    if (!activities) return [];
    const found = new Set<number>();
    for (const activity of activities) {
      found.add(new Date(activity.startedAt).getFullYear());
    }
    return [...found].sort((a, b) => a - b);
  }, [activities]);

  const resolvedIndex =
    years.length === 0
      ? 0
      : Math.max(
          0,
          Math.min(
            years.length - 1,
            selectedYear === null
              ? years.length - 1
              : years.indexOf(selectedYear)
          )
        );
  const year = years[resolvedIndex];

  const summary = useMemo(
    () => (activities && year ? computeYearSummary(activities, year) : null),
    [activities, year]
  );

  if (loading) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Year in review
        </h2>
        <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </section>
    );
  }

  if (!activities?.length || !summary || !year) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Year in review
        </h2>
        {years.length > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-7 rounded-full text-muted-foreground"
              disabled={resolvedIndex === 0}
              onClick={() => setSelectedYear(years[resolvedIndex - 1])}
              aria-label="Previous year"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <span className="numeral w-11 text-center text-sm font-medium">
              {year}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 rounded-full text-muted-foreground"
              disabled={resolvedIndex === years.length - 1}
              onClick={() => setSelectedYear(years[resolvedIndex + 1])}
              aria-label="Next year"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-border/60 bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          <span className="numeral font-medium text-foreground">
            {summary.count}
          </span>{" "}
          {summary.count === 1 ? "activity" : "activities"}
          {" · "}
          <span className="numeral font-medium text-foreground">
            {formatDistance(summary.distanceM, units)}
          </span>{" "}
          total
          {" · "}
          <span className="numeral font-medium text-foreground">
            {formatDuration(summary.durationSec)}
          </span>{" "}
          moving
          {" · "}
          <span className="numeral font-medium text-foreground">
            {summary.activeDays}
          </span>{" "}
          active {summary.activeDays === 1 ? "day" : "days"}
        </p>
        <CardShareButton
          render={() => renderYearCard(summary, units)}
          fileName={yearCardFileName(summary.year)}
          title={`Milemark ${summary.year}`}
          text={`${formatDistance(summary.distanceM, units)} across ${summary.count} ${
            summary.count === 1 ? "activity" : "activities"
          } in ${summary.year}`}
        />
      </div>
    </section>
  );
}