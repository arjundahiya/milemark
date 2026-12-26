import type { Activity, Split, Sport, TrackPoint } from "./db";

const EARTH_RADIUS_M = 6371000;

export function haversineM(a: TrackPoint, b: TrackPoint): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function withCumulativeDistance(route: TrackPoint[]): TrackPoint[] {
  let distance = 0;
  return route.map((point, i) => {
    if (i > 0) distance += haversineM(route[i - 1], point);
    return { ...point, distance };
  });
}

export function splitLengthM(sport: Sport): number {
  if (sport === "swim") return 100;
  if (sport === "row") return 500;
  return 1000;
}

export function elevationStats(route: TrackPoint[]): {
  gainM: number;
  minM?: number;
} {
  let gain = 0;
  let min: number | undefined;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1].altitude;
    const b = route[i].altitude;
    if (a === undefined || b === undefined) continue;
    const d = b - a;
    if (d > 0) gain += d;
    min = min === undefined ? Math.min(a, b) : Math.min(min, a, b);
  }
  return { gainM: Math.round(gain), minM: min };
}

export function heartRateStats(points: { hearRate?: number }[]): {
  avg?: number;
  max?: number;
} {
  const values = points
    .map((p) => p.hearRate)
    .filter((v): v is number => v !== undefined);
  if (!values.length) return {};
  return {
    avg: Math.round(values.reduce((s, v) => s + v, 0) / values.length),
    max: Math.max(...values),
  };
}

export interface SplitSeriesPoint {
  t: number;
  distance?: number;
  hearRate?: number;
  altitude?: number;
}

export function computeSplits(
  points: SplitSeriesPoint[],
  sport: Sport
): Split[] {
  if (points.length < 2) return [];
  const step = splitLengthM(sport);
  const splits: Split[] = [];
  let index = 1;
  let segStart = 0;
  let gain = 0;
  let hrSum = 0;
  let hrCount = 0;

  const close = (end: number) => {
    splits.push({
      index,
      distanceM: step,
      durationSec: Math.round(points[end].t - points[segStart].t),
      elevationGainM: Math.round(gain),
      avgHr: hrCount ? Math.round(hrSum / hrCount) : undefined,
    });
    index += 1;
    segStart = end;
    gain = 0;
    hrSum = 0;
    hrCount = 0;
  };

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.altitude !== undefined && b.altitude !== undefined && b.altitude > a.altitude) {
      gain += b.altitude - a.altitude;
    }
    if (b.hearRate !== undefined) {
      hrSum += b.hearRate;
      hrCount += 1;
    }
    if ((b.distance ?? 0) >= index * step) close(i);
  }

  const last = points[points.length - 1];
  const total = last.distance ?? 0;
  const remainder = total - (index - 1) * step;
  if (remainder >= step * 0.2) {
    splits.push({
      index,
      distanceM: Math.round(remainder),
      durationSec: Math.round(last.t - points[segStart].t),
      elevationGainM: Math.round(gain),
      avgHr: hrCount ? Math.round(hrSum / hrCount) : undefined,
    });
  }
  return splits;
}

export function summarizeActivities(activities: Activity[]): {
  count: number;
  distanceM: number;
  durationSec: number;
  elevationGainM: number;
} {
  let distanceM = 0;
  let durationSec = 0;
  let elevationGainM = 0;
  for (const activity of activities) {
    distanceM += activity.distanceM;
    durationSec += activity.durationSec;
    elevationGainM += activity.elevationGainM;
  }
  return {
    count: activities.length,
    distanceM,
    durationSec,
    elevationGainM,
  };
}

export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dailyAggregates(
  activities: Activity[],
  year: number
): Map<string, { durationSec: number; count: number }> {
  const byDay = new Map<string, { durationSec: number; count: number }>();
  for (const activity of activities) {
    if (new Date(activity.startedAt).getFullYear() !== year) continue;
    const key = dayKey(activity.startedAt);
    const entry = byDay.get(key);
    if (entry) {
      entry.durationSec += activity.durationSec;
      entry.count += 1;
    } else {
      byDay.set(key, { durationSec: activity.durationSec, count: 1 });
    }
  }
  return byDay;
}