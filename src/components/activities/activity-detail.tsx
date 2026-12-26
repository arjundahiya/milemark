"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleX, FileDown, Pencil, Trash2 } from "lucide-react";
import { db, type Activity } from "@/lib/db";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  formatTime,
  SPORT_LABEL,
} from "@/lib/format";
import { buildGpx, gpxFileName } from "@/lib/gpx-export";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useUnits } from "@/hooks/use-units";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { SportIcon } from "@/components/sport-icon";
import { RouteMap } from "@/components/activities/route-map";
import { ElevationChart } from "@/components/activities/elevation-chart";
import { HeartRateChart } from "@/components/activities/heart-rate-chart";
import { SplitsTable } from "@/components/activities/splits-table";
import { ShareButton } from "@/components/activities/share-button";

const calorieFormatter = new Intl.NumberFormat("en-GB");

function downloadGpx(activity: Activity) {
  const blob = new Blob([buildGpx(activity)], {
    type: "application/gpx+xml",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = gpxFileName(activity);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card px-4 py-3">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="numeral mt-1 text-lg font-semibold tracking-tight">
        {value}
      </dd>
      {sub && (
        <dd className="numeral mt-0.5 text-xs text-muted-foreground">{sub}</dd>
      )}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-60" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[88px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

function DetailContent({ activity }: { activity: Activity }) {
  const units = useUnits();
  const { data: settings } = useLiveQuery(() => db.settings.get("settings"));
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const title = activity.name ?? SPORT_LABEL[activity.sport];
    document.title = `${title} · ${formatDay(activity.startedAt)} · Milemark`;
  }, [activity]);

  async function handleDelete() {
    setDeleting(true);
    try {
      await db.activities.where("uuid").equals(activity.uuid).delete();
      router.push("/activities");
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  const hasElevation = activity.elevationMinM !== undefined;
  const stats: { label: string; value: string; sub?: string }[] = [
    {
      label: "Distance",
      value: formatDistance(activity.distanceM, units),
    },
    {
      label: "Pace",
      value: formatPaceFor(
        activity.sport,
        activity.durationSec / Math.max(1, activity.distanceM),
        units
      ),
    },
    {
      label: "Duration",
      value: formatDuration(activity.durationSec),
    },
  ];
  if (activity.sport !== "row") {
    stats.push({
      label: "Elevation",
      value: formatElevation(activity.elevationGainM, units),
      sub:
        activity.elevationMinM !== undefined
          ? `min ${formatElevation(activity.elevationMinM, units)}`
          : undefined,
    });
  }
  if (activity.calories !== undefined) {
    stats.push({
      label: "Calories",
      value: `${calorieFormatter.format(activity.calories)} kcal`,
    });
  }
  if (activity.avgHr !== undefined) {
    stats.push({ label: "Avg HR", value: `${activity.avgHr} bpm` });
  }
  if (activity.maxHr !== undefined) {
    stats.push({ label: "Max HR", value: `${activity.maxHr} bpm` });
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/activities"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          All activities
        </Link>
        <div className="mt-5 flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <SportIcon sport={activity.sport} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">
                {activity.name ?? SPORT_LABEL[activity.sport]}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="numeral">
                  {formatDay(activity.startedAt)} ·{" "}
                  {formatTime(activity.startedAt)} ·{" "}
                  {SPORT_LABEL[activity.sport]}
                </span>
                {activity.source === "demo" && (
                  <Badge variant="secondary" className="rounded-full">
                    Demo data
                  </Badge>
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link href={`/activities/${activity.uuid}/edit`}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit
              </Link>
            </Button>
            {activity.route.length >= 2 && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => downloadGpx(activity)}
              >
                <FileDown className="h-4 w-4" aria-hidden="true" />
                Export GPX
              </Button>
            )}
            <ShareButton activity={activity} units={units} />
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full text-destructive hover:text-destructive"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete this activity?</DialogTitle>
                  <DialogDescription>
                    This removes the activity and all of its data from this
                    browser. This can&apos;t be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="ghost"
                    onClick={() => setConfirmOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        {activity.notes && (
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground">
            {activity.notes}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Stat
            key={stat.label}
            label={stat.label}
            value={stat.value}
            sub={stat.sub}
          />
        ))}
      </dl>

      <RouteMap route={activity.route} splits={activity.splits} />

      <div className="grid gap-6 lg:grid-cols-2">
        <ElevationChart route={activity.route} />
        <HeartRateChart
          route={activity.route}
          avgHr={activity.avgHr}
          hrSeries={activity.hrSeries}
          maxHr={settings?.maxHr}
        />
      </div>

      <SplitsTable
        splits={activity.splits}
        hasElevation={hasElevation}
        sport={activity.sport}
      />
    </div>
  );
}

export function ActivityDetail({ id }: { id: string }) {
  const { data, loading, error } = useLiveQuery(
    () => db.activities.where("uuid").equals(id).first()
  );

  if (loading) return <DetailSkeleton />;

  if (error) {
    return (
      <ErrorState
        title="Couldn't load this activity"
        description="Something went wrong reading the local database. Your data is still stored in this browser — try again."
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={CircleX}
        title="Activity not found"
        description="This activity isn't in your local history. It may have been deleted, or the link is out of date."
        action={
          <Button asChild className="rounded-full">
            <Link href="/activities">Back to all activities</Link>
          </Button>
        }
      />
    );
  }

  return <DetailContent activity={data} />;
}