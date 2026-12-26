import {
  DEFAULT_SETTINGS,
  db,
  type Activity,
  type HrSample,
  type Settings,
  type Sport,
  type TrackPoint,
} from "./db";
import {
  computeSplits,
  elevationStats,
  heartRateStats,
  withCumulativeDistance,
  type SplitSeriesPoint,
} from "./stats";
import { mondayOfWeek } from "./goals";

type Rand = () => number;

function mulberry32(seed: number): Rand {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPORTS: { sport: Sport; weight: number }[] = [
  { sport: "run", weight: 0.45 },
  { sport: "ride", weight: 0.22 },
  { sport: "walk", weight: 0.13 },
  { sport: "swim", weight: 0.1 },
  { sport: "row", weight: 0.1 },
];

const SPEED_M_S: Record<Sport, [number, number]> = {
  run: [2.9, 4.3],
  ride: [5.8, 8.6],
  walk: [1.25, 1.55],
  swim: [1.5, 1.9],
  row: [3.2, 5.2],
};

const DURATION_MIN: Record<Sport, [number, number]> = {
  run: [28, 68],
  ride: [45, 110],
  walk: [25, 55],
  swim: [22, 45],
  row: [20, 50],
};

export const KCAL_PER_MIN: Record<Sport, number> = {
  run: 13,
  ride: 9,
  walk: 5,
  swim: 11,
  row: 12,
};

const ELEVATION_AMP: Record<Sport, number> = {
  run: 22,
  ride: 85,
  walk: 10,
  swim: 0,
  row: 0,
};

const NAMES: Record<Sport, string[]> = {
  run: ["Morning loop", "Tempo run", "Easy shakeout", "Long run", "River loop"],
  ride: ["Commute spin", "Weekend ride", "Recovery spin", "Hill repeats"],
  walk: ["Evening walk", "Lunch loop", "Canal walk"],
  swim: ["Pool session", "Intervals", "Open water"],
  row: ["Steady state", "Erg intervals", "Pyramid", "Test piece", "Power 10s"],
};

function pickSport(rand: Rand): Sport {
  const r = rand();
  let acc = 0;
  for (const { sport, weight } of SPORTS) {
    acc += weight;
    if (r <= acc) return sport;
  }
  return "run";
}

function offsetLatLon(
  center: { lat: number; lon: number },
  eastM: number,
  northM: number
) {
  return {
    lat: center.lat + northM / 111320,
    lon: center.lon + eastM / (111320 * Math.cos((center.lat * Math.PI) / 180)),
  };
}

function generateRoute(
  rand: Rand,
  center: { lat: number; lon: number },
  distanceM: number,
  sport: Sport
): TrackPoint[] {
  const laps = 1 + Math.floor(rand() * 2.4);
  const radius = distanceM / laps / (2 * Math.PI);
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const amp = ELEVATION_AMP[sport];
  const baseAlt = 2 + rand() * 6;
  const stepM = 9 + rand() * 6;
  const count = Math.min(1500, Math.max(24, Math.round(distanceM / stepM)));
  const points: TrackPoint[] = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2 * laps;
    const wobble =
      1 +
      0.16 * Math.sin(2 * theta + p1) +
      0.1 * Math.sin(5 * theta + p2);
    const r = radius * wobble;
    const { lat, lon } = offsetLatLon(
      center,
      Math.cos(theta) * r + (rand() - 0.5) * 3,
      Math.sin(theta) * r + (rand() - 0.5) * 3
    );
    const altitude =
      amp === 0
        ? undefined
        : baseAlt +
          amp * (0.5 + 0.5 * Math.sin(3 * theta + p1)) +
          amp * 0.12 * Math.sin(7 * theta + p2);
    points.push({ t: 0, lat, lon, altitude });
  }
  return points;
}

function generateActivity(
  rand: Rand,
  center: { lat: number; lon: number },
  startedAt: number,
  idx: number
): Activity {
  const sport = pickSport(rand);
  const [dMin, dMax] = DURATION_MIN[sport];
  const durationMin = dMin + rand() * (dMax - dMin);
  const [vMin, vMax] = SPEED_M_S[sport];
  const speed = vMin + rand() * (vMax - vMin);
  const pool = NAMES[sport];
  if (sport === "row") {
    const durationSec = Math.round(durationMin * 60);
    const totalT = Math.max(1, durationSec);
    const rest = 58 + rand() * 10;
    const samples: SplitSeriesPoint[] = [];
    const hrSeries: HrSample[] = [];
    for (let t = 0; t <= totalT; t += 5) {
      const progress = t / totalT;
      const hearRate = Math.round(
        Math.min(
          175,
          Math.max(
            52,
            rest +
              0.85 * 62 +
              6 * progress +
              8 * Math.sin(progress * Math.PI * 2 + idx * 1.7) +
              (rand() - 0.5) * 7
          )
        )
      );
      samples.push({
        t,
        distance: Math.round(speed * t + 12 * Math.sin(t / 45 + idx)),
        hearRate,
      });
      hrSeries.push({ t, hearRate });
    }
    const { avg, max } = heartRateStats(samples);
    return {
      uuid: `demo-${String(idx).padStart(3, "0")}`,
      sport,
      name: rand() < 0.6 ? pool[Math.floor(rand() * pool.length)] : undefined,
      startedAt,
      durationSec,
      distanceM:
        samples[samples.length - 1].distance ??
        Math.round(speed * durationSec),
      elevationGainM: 0,
      avgHr: avg,
      maxHr: max,
      calories: Math.round(
        (durationSec / 60) * KCAL_PER_MIN[sport] * (0.9 + rand() * 0.2)
      ),
      hrSeries,
      route: [],
      splits: computeSplits(samples, sport),
      source: "demo",
      createdAt: startedAt,
      updatedAt: startedAt,
    };
  }
  const nominal = Math.round(speed * durationMin * 60);
  const route = withCumulativeDistance(generateRoute(rand, center, nominal, sport));
  let t = 0;
  for (let i = 1; i < route.length; i++) {
    const seg = (route[i].distance ?? 0) - (route[i - 1].distance ?? 0);
    const v = speed * (1 + 0.18 * Math.sin(i / 7));
    t += seg / Math.max(0.5, v);
    route[i].t = Math.round(t);
  }
  const totalT = Math.max(1, route[route.length - 1].t);
  const rest = 58 + rand() * 10;
  const effort =
    sport === "ride" ? 0.75 : sport === "run" ? 0.85 : sport === "walk" ? 0.45 : 0.65;
  const hrCap = sport === "swim" ? 165 : 188;
  for (const p of route) {
    const progress = p.t / totalT;
    const hr =
      rest +
      effort * 62 +
      6 * progress +
      8 * Math.sin(progress * Math.PI * 2 + idx * 1.7) +
      (rand() - 0.5) * 7;
    p.hearRate = Math.round(Math.min(hrCap, Math.max(52, hr)));
  }
  const distanceM = Math.round(route[route.length - 1].distance ?? nominal);
  const durationSec = Math.round(route[route.length - 1].t);
  const { gainM, minM } = elevationStats(route);
  const { avg, max } = heartRateStats(route);
  const splits = computeSplits(route, sport);
  return {
    uuid: `demo-${String(idx).padStart(3, "0")}`,
    sport,
    name: rand() < 0.6 ? pool[Math.floor(rand() * pool.length)] : undefined,
    startedAt,
    durationSec,
    distanceM,
    elevationGainM: gainM,
    elevationMinM: minM,
    avgHr: avg,
    maxHr: max,
    calories: Math.round(
      (durationSec / 60) * KCAL_PER_MIN[sport] * (0.9 + rand() * 0.2)
    ),
    route,
    splits,
    source: "demo",
    createdAt: startedAt,
    updatedAt: startedAt,
  };
}

const SESSION_DAYS = [1, 2, 3, 5, 6];

function generateDemoActivities(
  center: { lat: number; lon: number },
  weeks = 12
): Activity[] {
  const rand = mulberry32(0x4d4c454d);
  const activities: Activity[] = [];
  const monday = mondayOfWeek();
  const now = Date.now();
  let idx = 0;
  for (let w = weeks - 1; w >= 0; w--) {
    for (const dayOffset of SESSION_DAYS) {
      const date = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() - w * 7 + dayOffset
      );
      const startOfDay = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
      );
      if (startOfDay.getTime() > now) continue;
      if (rand() < 0.22) continue;
      const evening = rand() < 0.35;
      const hour = evening ? 17 + Math.floor(rand() * 2) : 6 + Math.floor(rand() * 3);
      const minute = Math.floor(rand() * 60);
      const startedAt = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        hour,
        minute
      ).getTime();
      if (startedAt > now) continue;
      activities.push(generateActivity(rand, center, startedAt, idx));
      idx += 1;
    }
  }
  return activities;
}

async function doEnsure(): Promise<void> {
  await db.transaction("rw", db.activities, db.settings, async () => {
    let settings = await db.settings.get("settings");
    if (!settings) {
      settings = { ...DEFAULT_SETTINGS };
      await db.settings.add(settings);
    }
    if (settings.demoSeeded) return;
    const demoCount = await db.activities.where("source").equals("demo").count();
    if (demoCount > 0) {
      await db.settings.update("settings", { demoSeeded: true });
      return;
    }
    const activities = generateDemoActivities(settings.demoCenter);
    await db.activities.bulkAdd(activities);
    await db.settings.update("settings", { demoSeeded: true });
  });
}

let seedPromise: Promise<void> | null = null;

export function ensureDemoData(): Promise<void> {
  if (!seedPromise) seedPromise = doEnsure();
  return seedPromise;
}

export async function getSettings(): Promise<Settings> {
  const settings = await db.settings.get("settings");
  if (settings) return settings;
  const fresh = { ...DEFAULT_SETTINGS };
  await db.settings.put(fresh);
  return fresh;
}

export async function clearDemoData(): Promise<void> {
  await db.transaction("rw", db.activities, db.settings, async () => {
    await db.activities.where("source").equals("demo").delete();
    const settings = await db.settings.get("settings");
    if (settings) await db.settings.update("settings", { demoSeeded: false });
  });
}