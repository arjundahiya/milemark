"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { formatDay, formatDuration } from "@/lib/format";
import { dailyAggregates, dayKey } from "@/lib/stats";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const CELL = 11;
const GAP = 3;
const LEVEL_OPACITY = [0, 0.25, 0.45, 0.65, 0.85, 1];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

interface HeatCell {
  ts: number;
  inYear: boolean;
  durationSec: number;
  count: number;
}

function levelFor(durationSec: number, maxDurationSec: number): number {
  if (durationSec <= 0 || maxDurationSec <= 0) return 0;
  return Math.max(
    1,
    Math.min(5, Math.ceil((durationSec / maxDurationSec) * 5))
  );
}

function cellTitle(cell: HeatCell, year: number): string {
  const label = `${formatDay(cell.ts)} ${year}`;
  if (cell.count === 0) return label;
  const sessions = cell.count === 1 ? "activity" : "activities";
  return `${label} · ${cell.count} ${sessions} · ${formatDuration(
    cell.durationSec
  )}`;
}

function HeatCellView({
  cell,
  year,
  maxDurationSec,
}: {
  cell: HeatCell;
  year: number;
  maxDurationSec: number;
}) {
  if (!cell.inYear) {
    return <span style={{ width: CELL, height: CELL }} />;
  }
  const level = levelFor(cell.durationSec, maxDurationSec);
  return (
    <span
      className={
        level === 0
          ? "rounded-[3px] bg-muted/50"
          : "rounded-[3px] bg-primary"
      }
      style={
        level === 0
          ? { width: CELL, height: CELL }
          : {
              width: CELL,
              height: CELL,
              opacity: LEVEL_OPACITY[level],
            }
      }
      title={cellTitle(cell, year)}
    />
  );
}

export function YearHeatmap() {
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

  const grid = useMemo(() => {
    if (!activities || !year) return null;
    const totals = dailyAggregates(activities, year);
    const jan1 = new Date(year, 0, 1);
    const gridStart = new Date(year, 0, 1 - ((jan1.getDay() + 6) % 7));
    const dec31 = new Date(year, 11, 31);
    const gridEnd = new Date(
      year,
      11,
      31 + (6 - ((dec31.getDay() + 6) % 7))
    );
    let maxDurationSec = 0;
    const weeks: HeatCell[][] = [];
    const monthLabels: (string | null)[] = [];
    let prevMonth = -1;
    const cursor = new Date(gridStart);
    while (cursor.getTime() <= gridEnd.getTime()) {
      const week: HeatCell[] = [];
      monthLabels.push(null);
      for (let row = 0; row < 7; row++) {
        const inYear = cursor.getFullYear() === year;
        const day = inYear ? totals.get(dayKey(cursor.getTime())) : undefined;
        week.push({
          ts: cursor.getTime(),
          inYear,
          durationSec: day?.durationSec ?? 0,
          count: day?.count ?? 0,
        });
        if (inYear) {
          const month = cursor.getMonth();
          if (month !== prevMonth) {
            prevMonth = month;
            const labelIndex = monthLabels.length - 1;
            if (monthLabels[labelIndex] === null) {
              monthLabels[labelIndex] = MONTH_SHORT[month];
            }
          }
          const durationSec = day?.durationSec ?? 0;
          if (durationSec > maxDurationSec) maxDurationSec = durationSec;
        }
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }
    return { weeks, monthLabels, maxDurationSec };
  }, [activities, year]);

  if (loading) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Training year
        </h2>
        <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      </section>
    );
  }

  if (!activities || activities.length === 0 || !grid || !year) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Training year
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
      <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
        <div className="overflow-x-auto pb-1">
          <div className="flex gap-2" style={{ width: "fit-content" }}>
            <div
              className="flex flex-col"
              style={{ gap: GAP, paddingTop: 18 }}
            >
              {WEEKDAY_LABELS.map((label, row) => (
                <span
                  key={row}
                  className="flex items-center text-[10px] text-muted-foreground"
                  style={{ height: CELL, width: 24 }}
                >
                  {label}
                </span>
              ))}
            </div>
            <div>
              <div
                className="flex items-end"
                style={{ gap: GAP, height: 14, paddingBottom: 4 }}
              >
                {grid.monthLabels.map((label, col) => (
                  <span
                    key={col}
                    className="whitespace-nowrap text-[10px] leading-none text-muted-foreground"
                    style={{ width: CELL }}
                  >
                    {label ?? ""}
                  </span>
                ))}
              </div>
              <div className="flex" style={{ gap: GAP }}>
                {grid.weeks.map((week, col) => (
                  <div
                    key={col}
                    className="flex flex-col"
                    style={{ gap: GAP }}
                  >
                    {week.map((cell, row) => (
                      <HeatCellView
                        key={row}
                        cell={cell}
                        year={year}
                        maxDurationSec={grid.maxDurationSec}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
          <span>Less</span>
          {LEVEL_OPACITY.map((opacity, level) =>
            level === 0 ? (
              <span
                key={level}
                className="rounded-[3px] bg-muted/50"
                style={{ width: CELL, height: CELL }}
              />
            ) : (
              <span
                key={level}
                className="rounded-[3px] bg-primary"
                style={{ width: CELL, height: CELL, opacity }}
              />
            )
          )}
          <span>More</span>
        </div>
      </div>
    </section>
  );
}