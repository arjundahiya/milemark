import type { Activity, Sport, TrackPoint } from "./db";

export const PACE_MIN_M: Record<Sport, number> = {
  run: 5000,
  ride: 10000,
  walk: 3000,
  swim: 1000,
  row: 2000,
};

export interface DistanceRecord {
  activity: Activity;
  meters: number;
}

export interface PaceRecord {
  activity: Activity;
  secPerMeter: number;
}

export interface ClimbRecord {
  activity: Activity;
  meters: number;
}

export interface SportRecords {
  longestDistance?: DistanceRecord;
  fastestPace?: PaceRecord;
  biggestClimb?: ClimbRecord;
}

export interface RecordSet {
  overall: SportRecords;
  perSport: Record<Sport, SportRecords>;
}

const SPORTS: Sport[] = ["run", "ride", "walk", "swim", "row"];

export function computeRecords(activities: Activity[]): RecordSet {
  const perSport = {} as Record<Sport, SportRecords>;
  for (const sport of SPORTS) {
    perSport[sport] = {};
  }
  const overall: SportRecords = {};

  for (const activity of activities) {
    const bucket = perSport[activity.sport];

    if (
      !bucket.longestDistance ||
      activity.distanceM > bucket.longestDistance.meters
    ) {
      bucket.longestDistance = { activity, meters: activity.distanceM };
    }
    if (
      !overall.longestDistance ||
      activity.distanceM > overall.longestDistance.meters
    ) {
      overall.longestDistance = { activity, meters: activity.distanceM };
    }

    if (activity.distanceM >= PACE_MIN_M[activity.sport]) {
      const secPerMeter = activity.durationSec / activity.distanceM;
      if (!bucket.fastestPace || secPerMeter < bucket.fastestPace.secPerMeter) {
        bucket.fastestPace = { activity, secPerMeter };
      }
      if (
        !overall.fastestPace ||
        secPerMeter < overall.fastestPace.secPerMeter
      ) {
        overall.fastestPace = { activity, secPerMeter };
      }
    }

    if (
      activity.elevationGainM > 0 &&
      (!bucket.biggestClimb ||
        activity.elevationGainM > bucket.biggestClimb.meters)
    ) {
      bucket.biggestClimb = { activity, meters: activity.elevationGainM };
    }
    if (
      activity.elevationGainM > 0 &&
      (!overall.biggestClimb ||
        activity.elevationGainM > overall.biggestClimb.meters)
    ) {
      overall.biggestClimb = { activity, meters: activity.elevationGainM };
    }
  }

  return { overall, perSport };
}

export interface Streaks {
  current: number;
  longest: number;
  activeDays: number;
  activeToday: boolean;
  lastActivityAt?: number;
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function computeStreaks(activities: Activity[]): Streaks {
  if (!activities.length) {
    return { current: 0, longest: 0, activeDays: 0, activeToday: false };
  }

  let lastActivityAt = activities[0].startedAt;
  const dayStarts = new Set<number>();
  for (const activity of activities) {
    if (activity.startedAt > lastActivityAt) {
      lastActivityAt = activity.startedAt;
    }
    dayStarts.add(dayStart(new Date(activity.startedAt)));
  }

  const days = Array.from(dayStarts).sort((a, b) => a - b);

  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const expected = dayStart(addDays(new Date(days[i - 1]), 1));
    if (days[i] === expected) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const today = dayStart(new Date());
  const lastDay = days[days.length - 1];
  const activeToday = lastDay === today;
  let current = 0;
  if (activeToday || lastDay === dayStart(addDays(new Date(), -1))) {
    current = 1;
    for (let i = days.length - 2; i >= 0; i--) {
      const expected = dayStart(addDays(new Date(days[i + 1]), -1));
      if (days[i] === expected) {
        current += 1;
      } else {
        break;
      }
    }
  }

  return {
    current,
    longest,
    activeDays: days.length,
    activeToday,
    lastActivityAt,
  };
}

export const RECORD_DISTANCES: Record<Sport, number[]> = {
  run: [5000, 10000, 21097.5, 42195],
  ride: [20000, 50000, 100000],
  walk: [5000, 10000],
  swim: [400, 800, 1500],
  row: [2000, 5000, 10000],
};

export interface DistanceRecordEntry {
  sport: Sport;
  meters: number;
  activity: Activity;
  elapsedSec: number;
  secPerMeter: number;
}

function elapsedAtDistance(
  route: TrackPoint[],
  target: number
): number | undefined {
  const start = route[0].t;
  for (let i = 1; i < route.length; i++) {
    const before = route[i - 1];
    const after = route[i];
    if (before.distance === undefined || after.distance === undefined) {
      continue;
    }
    if (before.distance <= target && target <= after.distance) {
      const span = after.distance - before.distance;
      const fraction = span > 0 ? (target - before.distance) / span : 1;
      return before.t + fraction * (after.t - before.t) - start;
    }
  }
  return undefined;
}

export function computeDistanceRecords(
  activities: Activity[]
): DistanceRecordEntry[] {
  const best = new Map<string, DistanceRecordEntry>();
  for (const activity of activities) {
    const route = activity.route;
    if (route.length < 2) continue;
    let total = 0;
    let complete = true;
    for (const point of route) {
      if (point.distance === undefined) {
        complete = false;
        break;
      }
      total = point.distance;
    }
    if (!complete) continue;
    for (const meters of RECORD_DISTANCES[activity.sport]) {
      if (total < meters) continue;
      const elapsedSec = elapsedAtDistance(route, meters);
      if (elapsedSec === undefined) continue;
      const secPerMeter = elapsedSec / meters;
      const key = `${activity.sport}:${meters}`;
      const existing = best.get(key);
      if (!existing || secPerMeter < existing.secPerMeter) {
        best.set(key, {
          sport: activity.sport,
          meters,
          activity,
          elapsedSec,
          secPerMeter,
        });
      }
    }
  }
  return [...best.values()].sort((a, b) => {
    const bySport = SPORTS.indexOf(a.sport) - SPORTS.indexOf(b.sport);
    return bySport !== 0 ? bySport : a.meters - b.meters;
  });
}
