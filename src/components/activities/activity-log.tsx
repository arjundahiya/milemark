"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { List, Search } from "lucide-react";
import { db } from "@/lib/db";
import type { Activity } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import {
  formatDistance,
  formatDuration,
  formatMonthHeading,
  SPORT_LABEL,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { summarizeActivities } from "@/lib/stats";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityRow } from "@/components/activities/activity-row";
import {
  ActivityToolbar,
  DEFAULT_FILTERS,
  type ActivityFilters,
} from "@/components/activities/activity-toolbar";
import { ActivitySummary } from "@/components/activities/activity-summary";

const PAGE_SIZE = 50;
const DAY_MS = 86_400_000;
const NOW_MS = Date.now();
const YEAR_START_MS = new Date(new Date().getFullYear(), 0, 1).getTime();

interface MonthGroup {
  key: string;
  startedAt: number;
  activities: Activity[];
}

export function ActivityLog() {
  const units = useUnits();
  const [filters, setFilters] = useState<ActivityFilters>(DEFAULT_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { data: activities, loading, error } = useLiveQuery(() =>
    db.activities.toArray()
  );

  const updateFilters = (patch: Partial<ActivityFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };

  const filtered = useMemo(() => {
    if (!activities) return [];
    const query = filters.search.trim().toLowerCase();
    let list = activities;
    if (filters.sport !== "all") {
      list = list.filter((activity) => activity.sport === filters.sport);
    }
    if (filters.range === "30d") {
      list = list.filter(
        (activity) => activity.startedAt >= NOW_MS - 30 * DAY_MS
      );
    } else if (filters.range === "90d") {
      list = list.filter(
        (activity) => activity.startedAt >= NOW_MS - 90 * DAY_MS
      );
    } else if (filters.range === "year") {
      list = list.filter((activity) => activity.startedAt >= YEAR_START_MS);
    }
    if (query) {
      list = list.filter((activity) =>
        (activity.name ?? SPORT_LABEL[activity.sport])
          .toLowerCase()
          .includes(query)
      );
    }
    const sorted = [...list];
    switch (filters.sort) {
      case "newest":
        sorted.sort((a, b) => b.startedAt - a.startedAt);
        break;
      case "oldest":
        sorted.sort((a, b) => a.startedAt - b.startedAt);
        break;
      case "distance":
        sorted.sort(
          (a, b) => b.distanceM - a.distanceM || b.startedAt - a.startedAt
        );
        break;
      case "duration":
        sorted.sort(
          (a, b) => b.durationSec - a.durationSec || b.startedAt - a.startedAt
        );
        break;
    }
    return sorted;
  }, [activities, filters]);

  const visible = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const grouped = useMemo(() => {
    if (filters.sort !== "newest" && filters.sort !== "oldest") return null;
    const groups: MonthGroup[] = [];
    for (const activity of visible) {
      const date = new Date(activity.startedAt);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.activities.push(activity);
      } else {
        groups.push({ key, startedAt: activity.startedAt, activities: [activity] });
      }
    }
    return groups;
  }, [visible, filters.sort]);

  if (loading) {
    return (
      <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Couldn't load your activities"
        description="Something went wrong reading the local database. Your data is still stored in this browser — try again."
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!activities?.length) {
    return (
      <EmptyState
        icon={List}
        title="No activities yet"
        description="Import a GPX, TCX or FIT file to get your log started."
        action={
          <Button asChild className="rounded-full">
            <Link href="/import">Import a file</Link>
          </Button>
        }
      />
    );
  }

  const noResults = filtered.length === 0;
  const remaining = filtered.length - visibleCount;

  return (
    <div className="space-y-6">
      <ActivityToolbar filters={filters} onChange={updateFilters} />
      {!noResults && <ActivitySummary activities={filtered} />}
      {noResults ? (
        <EmptyState
          icon={Search}
          title="No matching activities"
          description="Nothing fits the current filters. Try a different sport, date range or search term."
          action={
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => updateFilters(DEFAULT_FILTERS)}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card">
            {grouped
              ? grouped.map((group) => {
                  const subtotal = summarizeActivities(group.activities);
                  return (
                    <li key={group.key}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/60 bg-muted/40 px-5 py-2.5">
                        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                          {formatMonthHeading(group.startedAt)}
                        </h2>
                        <p className="numeral text-xs text-muted-foreground">
                          {subtotal.count} · {formatDistance(subtotal.distanceM, units)} ·{" "}
                          {formatDuration(subtotal.durationSec)}
                        </p>
                      </div>
                      <ul className="divide-y divide-border/60">
                        {group.activities.map((activity) => (
                          <ActivityRow
                            key={activity.uuid}
                            activity={activity}
                          />
                        ))}
                      </ul>
                    </li>
                  );
                })
              : visible.map((activity) => (
                  <ActivityRow key={activity.uuid} activity={activity} />
                ))}
          </ul>
          {remaining > 0 && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Show {remaining} more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}