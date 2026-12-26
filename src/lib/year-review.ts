import type { Activity, Sport } from "./db";
import { dayKey, summarizeActivities } from "./stats";

export interface YearSummary {
  year: number;
  count: number;
  distanceM: number;
  durationSec: number;
  elevationGainM: number;
  activeDays: number;
  longestM: number;
  topSport: Sport;
  firstAt: number;
  lastAt: number;
  monthlyM: number[];
}

export function computeYearSummary(
  activities: Activity[],
  year: number
): YearSummary | null {
  const inYear = activities.filter(
    (activity) => new Date(activity.startedAt).getFullYear() === year
  );
  if (!inYear.length) return null;

  const totals = summarizeActivities(inYear);
  const monthlyM = Array.from({ length: 12 }, () => 0);
  const sportCounts = new Map<Sport, number>();
  const days = new Set<string>();
  let longestM = 0;
  let firstAt = inYear[0].startedAt;
  let lastAt = inYear[0].startedAt;

  for (const activity of inYear) {
    const started = new Date(activity.startedAt);
    monthlyM[started.getMonth()] += activity.distanceM;
    sportCounts.set(
      activity.sport,
      (sportCounts.get(activity.sport) ?? 0) + 1
    );
    days.add(dayKey(activity.startedAt));
    if (activity.distanceM > longestM) longestM = activity.distanceM;
    if (activity.startedAt < firstAt) firstAt = activity.startedAt;
    if (activity.startedAt > lastAt) lastAt = activity.startedAt;
  }

  let topSport: Sport = "run";
  let topCount = -1;
  for (const [sport, count] of sportCounts) {
    if (count > topCount) {
      topCount = count;
      topSport = sport;
    }
  }

  return {
    year,
    count: totals.count,
    distanceM: totals.distanceM,
    durationSec: totals.durationSec,
    elevationGainM: totals.elevationGainM,
    activeDays: days.size,
    longestM,
    topSport,
    firstAt,
    lastAt,
    monthlyM,
  };
}