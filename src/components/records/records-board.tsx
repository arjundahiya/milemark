"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  Crown,
  Flame,
  Mountain,
  Ruler,
  Timer,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { db, type Activity, type Sport } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import {
  computeDistanceRecords,
  computeRecords,
  computeStreaks,
  type DistanceRecordEntry,
  type SportRecords,
  type Streaks,
} from "@/lib/records";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  SPORT_LABEL,
  type Units,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { SportIcon } from "@/components/sport-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";

const SPORT_ORDER: Sport[] = ["run", "ride", "walk", "swim", "row"];

export function RecordsBoard() {
  const units = useUnits();
  const { data: activities, loading, error } = useLiveQuery(() =>
    db.activities.toArray()
  );

  const computed = useMemo(() => {
    const all = activities ?? [];
    return {
      all,
      records: computeRecords(all),
      streaks: computeStreaks(all),
      distanceRecords: computeDistanceRecords(all),
    };
  }, [activities]);

  if (loading) return <SkeletonView />;

  if (error) {
    return (
      <ErrorState
        title="Couldn't load your records"
        description="Something went wrong reading the local database. Your data is still stored in this browser — try again."
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!computed.all.length) {
    return (
      <EmptyState
        icon={Trophy}
        title="No records yet"
        description="Log or import an activity and your personal records and streaks will appear here."
        action={
          <Button asChild className="rounded-full">
            <Link href="/activities/new">Log an activity</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <StreakBand streaks={computed.streaks} />
      <RecordCards records={computed.records.overall} units={units} />
      <DistanceRecordsTable
        records={computed.distanceRecords}
        units={units}
      />
      <SportTable perSport={computed.records.perSport} units={units} />
    </div>
  );
}

function streakHint(streaks: Streaks): string {
  if (streaks.activeToday) return "Active today — nice one.";
  if (streaks.current > 0) return "Log today to keep it alive.";
  if (streaks.lastActivityAt) {
    return `Last active ${formatDay(streaks.lastActivityAt)}.`;
  }
  return "Log an activity to start a streak.";
}

function StreakBand({ streaks }: { streaks: Streaks }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
        Streaks
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Flame className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Current
            </p>
          </div>
          <p className="numeral mt-3 text-3xl font-semibold tracking-tight">
            {streaks.current}
            <span className="ml-1.5 text-sm font-medium text-muted-foreground">
              {streaks.current === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {streakHint(streaks)}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <Crown className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Longest
            </p>
          </div>
          <p className="numeral mt-3 text-3xl font-semibold tracking-tight">
            {streaks.longest}
            <span className="ml-1.5 text-sm font-medium text-muted-foreground">
              {streaks.longest === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            consecutive active days
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <CalendarCheck className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Active days
            </p>
          </div>
          <p className="numeral mt-3 text-3xl font-semibold tracking-tight">
            {streaks.activeDays}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            days with at least one session
          </p>
        </div>
      </div>
    </section>
  );
}

function ActivityContext({
  activity,
  extra,
}: {
  activity: Activity;
  extra?: string;
}) {
  return (
    <>
      <SportIcon sport={activity.sport} className="size-3.5 shrink-0" />
      <span className="truncate">
        {activity.name ?? SPORT_LABEL[activity.sport]} ·{" "}
        {formatDay(activity.startedAt)}
        {extra ? ` · ${extra}` : ""}
      </span>
    </>
  );
}

function RecordCard({
  icon: Icon,
  label,
  value,
  activity,
  context,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  activity?: Activity;
  context: ReactNode;
}) {
  const inner = (
    <>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
          <Icon className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
      </div>
      <p className="numeral mt-3 text-3xl font-semibold tracking-tight">
        {value}
      </p>
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        {context}
      </p>
    </>
  );

  if (!activity) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
        {inner}
      </div>
    );
  }

  return (
    <Link
      href={`/activities/${activity.uuid}`}
      className="group rounded-2xl border border-border/60 bg-card px-5 py-4 transition-colors duration-150 hover:bg-accent/60"
    >
      {inner}
    </Link>
  );
}

function RecordCards({
  records,
  units,
}: {
  records: SportRecords;
  units: Units;
}) {
  const distance = records.longestDistance;
  const pace = records.fastestPace;
  const climb = records.biggestClimb;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
        Best of all time
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <RecordCard
          icon={Ruler}
          label="Longest distance"
          value={distance ? formatDistance(distance.meters, units) : "—"}
          activity={distance?.activity}
          context={
            distance ? (
              <ActivityContext activity={distance.activity} />
            ) : (
              "No qualifying activity yet."
            )
          }
        />
        <RecordCard
          icon={Timer}
          label="Fastest pace"
          value={pace ? formatPaceFor(pace.activity.sport, pace.secPerMeter, units) : "—"}
          activity={pace?.activity}
          context={
            pace ? (
              <ActivityContext
                activity={pace.activity}
                extra={formatDistance(pace.activity.distanceM, units)}
              />
            ) : (
              "Log a longer effort to set a pace record."
            )
          }
        />
        <RecordCard
          icon={Mountain}
          label="Biggest climb"
          value={climb ? formatElevation(climb.meters, units) : "—"}
          activity={climb?.activity}
          context={
            climb ? (
              <ActivityContext activity={climb.activity} />
            ) : (
              "No qualifying activity yet."
            )
          }
        />
      </div>
    </section>
  );
}

function SportTable({
  perSport,
  units,
}: {
  perSport: Record<Sport, SportRecords>;
  units: Units;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
        By sport
      </h2>
      <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Sport</TableHead>
              <TableHead className="text-right">Best distance</TableHead>
              <TableHead className="text-right">Fastest pace</TableHead>
              <TableHead className="pr-5 text-right">Biggest climb</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SPORT_ORDER.map((sport) => {
              const recs = perSport[sport];
              return (
                <TableRow key={sport}>
                  <TableCell className="pl-5">
                    <span className="flex items-center gap-2 font-medium">
                      <SportIcon
                        sport={sport}
                        className="size-4 text-muted-foreground"
                      />
                      {SPORT_LABEL[sport]}
                    </span>
                  </TableCell>
                  <TableCell className="numeral text-right">
                    {recs.longestDistance
                      ? formatDistance(recs.longestDistance.meters, units)
                      : "—"}
                  </TableCell>
                  <TableCell className="numeral text-right">
                    {recs.fastestPace
                      ? formatPaceFor(sport, recs.fastestPace.secPerMeter, units)
                      : "—"}
                  </TableCell>
                  <TableCell className="numeral pr-5 text-right">
                    {recs.biggestClimb
                      ? formatElevation(recs.biggestClimb.meters, units)
                      : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

function distanceLabel(meters: number, sport: Sport, units: Units): string {
  if (sport === "run") {
    if (meters === 21097.5) return "Half marathon";
    if (meters === 42195) return "Marathon";
  }
  return formatDistance(meters, units);
}

function DistanceRecordsTable({
  records,
  units,
}: {
  records: DistanceRecordEntry[];
  units: Units;
}) {
  if (!records.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
        Best by distance
      </h2>
      <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Sport</TableHead>
              <TableHead className="text-right">Distance</TableHead>
              <TableHead className="text-right">Time</TableHead>
              <TableHead className="text-right">Pace</TableHead>
              <TableHead className="pr-5 text-right">Set on</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((record) => (
              <TableRow
                key={`${record.sport}:${record.meters}`}
              >
                <TableCell className="pl-5">
                  <span className="flex items-center gap-2 font-medium">
                    <SportIcon
                      sport={record.sport}
                      className="size-4 text-muted-foreground"
                    />
                    {SPORT_LABEL[record.sport]}
                  </span>
                </TableCell>
                <TableCell className="numeral text-right">
                  {distanceLabel(record.meters, record.sport, units)}
                </TableCell>
                <TableCell className="numeral text-right">
                  {formatDuration(record.elapsedSec)}
                </TableCell>
                <TableCell className="numeral text-right">
                  {formatPaceFor(record.sport, record.secPerMeter, units)}
                </TableCell>
                <TableCell className="pr-5 text-right">
                  <Link
                    href={`/activities/${record.activity.uuid}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {formatDay(record.activity.startedAt)}
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Interpolated from GPS tracks — only activities with a recorded route
        count.
      </p>
    </section>
  );
}

function SkeletonView() {
  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-border/60 bg-card px-5 py-4"
          >
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="mt-3 h-8 w-24" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-border/60 bg-card px-5 py-4"
          >
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="mt-3 h-8 w-28" />
            <Skeleton className="mt-2 h-3 w-36" />
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border/60">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border-b border-border/60 px-5 py-4 last:border-b-0"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-4 w-16" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
