import {
  computeSplits,
  elevationStats,
  heartRateStats,
  withCumulativeDistance,
  type SplitSeriesPoint,
} from "./stats";
import { KCAL_PER_MIN } from "./demo";
import type { Activity, HrSample, Split, Sport, TrackPoint } from "./db";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MIN_POINTS = 2;

export type ImportFormat = "gpx" | "tcx" | "fit";

export interface ImportPreview {
  source: ImportFormat;
  fileName: string;
  suggestedName: string;
  suggestedSport: Sport;
  sportConfident: boolean;
  route: TrackPoint[];
  startedAt: number;
  durationSec: number;
  distanceM: number;
  elevationGainM: number;
  elevationMinM?: number;
  avgHr?: number;
  maxHr?: number;
  calories?: number;
  splits: Split[];
  samples?: SplitSeriesPoint[];
  hrSeries?: HrSample[];
  pointCount: number;
}

export type ImportParseResult =
  | { ok: true; preview: ImportPreview }
  | { ok: false; error: string };

interface RawPoint {
  lat: number;
  lon: number;
  altitude?: number;
  hearRate?: number;
  epochMs: number | null;
}

function byLocalName(root: Element | Document, name: string): Element[] {
  return Array.from(root.getElementsByTagNameNS("*", name));
}

function firstLocalName(
  root: Element | Document,
  name: string
): Element | null {
  return byLocalName(root, name)[0] ?? null;
}

function textOf(el: Element | null): string | undefined {
  const text = el?.textContent?.trim();
  return text ? text : undefined;
}

function numText(el: Element | null): number | undefined {
  const text = el?.textContent?.trim();
  if (!text) return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}

function numAttr(el: Element, name: string): number | null {
  const raw = el.getAttribute(name);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function parseEpoch(text: string | undefined): number | null {
  if (!text) return null;
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

function validLatLon(lat: number, lon: number): boolean {
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function hasParseError(doc: Document): boolean {
  return byLocalName(doc, "parsererror").length > 0;
}

function detectFormat(doc: Document): ImportFormat | null {
  const rootName = doc.documentElement?.localName?.toLowerCase();
  if (rootName === "gpx") return "gpx";
  if (rootName === "trainingcenterdatabase") return "tcx";
  if (byLocalName(doc, "trkpt").length > 0) return "gpx";
  if (byLocalName(doc, "Trackpoint").length > 0) return "tcx";
  return null;
}

function parseGpxPoints(doc: Document): RawPoint[] {
  const points: RawPoint[] = [];
  for (const trkpt of byLocalName(doc, "trkpt")) {
    const lat = numAttr(trkpt, "lat");
    const lon = numAttr(trkpt, "lon");
    if (lat === null || lon === null || !validLatLon(lat, lon)) continue;
    points.push({
      lat,
      lon,
      altitude: numText(firstLocalName(trkpt, "ele")),
      hearRate: numText(firstLocalName(trkpt, "hr")),
      epochMs: parseEpoch(textOf(firstLocalName(trkpt, "time"))),
    });
  }
  return points;
}

function parseTcxPoints(doc: Document): RawPoint[] {
  const points: RawPoint[] = [];
  for (const tp of byLocalName(doc, "Trackpoint")) {
    const position = firstLocalName(tp, "Position");
    const lat = position
      ? numText(firstLocalName(position, "LatitudeDegrees"))
      : undefined;
    const lon = position
      ? numText(firstLocalName(position, "LongitudeDegrees"))
      : undefined;
    if (lat === undefined || lon === undefined || !validLatLon(lat, lon)) {
      continue;
    }
    const hr = firstLocalName(tp, "HeartRateBpm");
    points.push({
      lat,
      lon,
      altitude: numText(firstLocalName(tp, "AltitudeMeters")),
      hearRate: hr ? numText(firstLocalName(hr, "Value")) : undefined,
      epochMs: parseEpoch(textOf(firstLocalName(tp, "Time"))),
    });
  }
  return points;
}

function mapSportText(text: string): { sport: Sport; confident: boolean } {
  if (!text) return { sport: "run", confident: false };
  if (/(cycl|bike|bik|ride)/.test(text)) {
    return { sport: "ride", confident: true };
  }
  if (/swim/.test(text)) return { sport: "swim", confident: true };
  if (/row/.test(text)) return { sport: "row", confident: true };
  if (/(walk|hik|pedest)/.test(text)) {
    return { sport: "walk", confident: true };
  }
  if (/(run|jog|trail)/.test(text)) return { sport: "run", confident: true };
  return { sport: "run", confident: false };
}

function gpxSportHint(doc: Document): { sport: Sport; confident: boolean } {
  const type = textOf(firstLocalName(doc, "type"))?.toLowerCase() ?? "";
  return mapSportText(type);
}

function tcxSportHint(doc: Document): { sport: Sport; confident: boolean } {
  const sportAttr = firstLocalName(doc, "Activity")
    ?.getAttribute("Sport")
    ?.toLowerCase();
  switch (sportAttr) {
    case "running":
      return { sport: "run", confident: true };
    case "biking":
      return { sport: "ride", confident: true };
    case "swimming":
      return { sport: "swim", confident: true };
    case "rowing":
      return { sport: "row", confident: true };
    case "walking":
      return { sport: "walk", confident: true };
    default:
      return { sport: "run", confident: false };
  }
}

function fileNameStem(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "") || fileName;
}

const FIT_EPOCH_MS = 631065600000;

function semicirclesToDegrees(value: number): number {
  return (value * 180) / 2 ** 31;
}

function fitDateTimeMs(
  value: number | Date | "min" | undefined
): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return FIT_EPOCH_MS + value * 1000;
  }
  return null;
}

function fitSportFromEnum(sport: number | string): Sport | null {
  switch (sport) {
    case 1:
      return "run";
    case 2:
    case 21:
      return "ride";
    case 5:
      return "swim";
    case 11:
    case 17:
      return "walk";
    case 15:
      return "row";
    default:
      return null;
  }
}

function fitSubSportFromEnum(subSport: number | string): Sport | null {
  switch (subSport) {
    case 1:
    case 45:
      return "run";
    case 5:
    case 6:
      return "ride";
    case 14:
      return "row";
    case 17:
      return "swim";
    case 27:
      return "walk";
    default:
      return null;
  }
}

function mapFitSport(
  sport: number | string | undefined,
  subSport: number | string | undefined
): { sport: Sport; confident: boolean } {
  if (sport !== undefined) {
    const direct = fitSportFromEnum(sport);
    if (direct) return { sport: direct, confident: true };
  }
  if (subSport !== undefined) {
    const viaSub = fitSubSportFromEnum(subSport);
    if (viaSub) return { sport: viaSub, confident: true };
  }
  return { sport: "run", confident: false };
}

function fitErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/compressed timestamp/.test(message)) {
    return "This FIT file uses a timestamp format that isn't supported yet — export as GPX or TCX and try again.";
  }
  if (/not a FIT file/.test(message)) {
    return "Couldn't read this file — it isn't a valid FIT export.";
  }
  if (/crc/i.test(message)) {
    return "This FIT file appears to be corrupt.";
  }
  return "Couldn't read this FIT file.";
}

async function parseFitFile(file: File): Promise<ImportParseResult> {
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { ok: false, error: "Couldn't read this file." };
  }

  let Decoder: (typeof import("@garmin/fitsdk"))["Decoder"];
  let Stream: (typeof import("@garmin/fitsdk"))["Stream"];
  try {
    ({ Decoder, Stream } = await import("@garmin/fitsdk"));
  } catch {
    return { ok: false, error: "Couldn't read this FIT file." };
  }

  const decoder = new Decoder(Stream.fromByteArray(bytes));
  if (!decoder.isFIT()) {
    return {
      ok: false,
      error: "Couldn't read this file — it isn't a valid FIT export.",
    };
  }

  const { messages, errors } = decoder.read({
    convertTypesToStrings: false,
    convertDateTimesToDates: false,
  });
  if (errors.length > 0) {
    return { ok: false, error: fitErrorMessage(errors[0]) };
  }

  const session = messages.sessionMesgs?.[0];
  const records = messages.recordMesgs ?? [];
  const sportHint = mapFitSport(session?.sport, session?.subSport);
  const sessionStartMs = fitDateTimeMs(session?.startTime);

  const points: RawPoint[] = [];
  const distanceSamples: {
    epochMs: number;
    distanceM: number;
    hr?: number;
  }[] = [];
  const hrSamples: { epochMs: number; hearRate: number }[] = [];
  let firstMs: number | null = null;
  let lastMs: number | null = null;
  let lastDistanceM = 0;
  let timedRecords = 0;
  let hrSum = 0;
  let hrCount = 0;
  let hrMax = 0;

  for (const record of records) {
    const epochMs = fitDateTimeMs(record.timestamp);
    if (epochMs === null) continue;
    timedRecords += 1;
    if (firstMs === null || epochMs < firstMs) firstMs = epochMs;
    if (lastMs === null || epochMs > lastMs) lastMs = epochMs;
    const hr = record.heartRate;
    if (hr !== undefined && hr > 0) {
      hrSum += hr;
      hrCount += 1;
      if (hr > hrMax) hrMax = hr;
      hrSamples.push({ epochMs, hearRate: hr });
    }
    if (
      typeof record.distance === "number" &&
      record.distance > lastDistanceM
    ) {
      lastDistanceM = record.distance;
    }
    if (
      typeof record.distance === "number" &&
      Number.isFinite(record.distance)
    ) {
      const entry: { epochMs: number; distanceM: number; hr?: number } = {
        epochMs,
        distanceM: record.distance,
      };
      if (hr !== undefined) entry.hr = hr;
      distanceSamples.push(entry);
    }
    const { positionLat, positionLong } = record;
    if (positionLat === undefined || positionLong === undefined) continue;
    const lat = semicirclesToDegrees(positionLat);
    const lon = semicirclesToDegrees(positionLong);
    if (!validLatLon(lat, lon)) continue;
    if (lat === 0 && lon === 0) continue;
    const point: RawPoint = { lat, lon, epochMs };
    if (record.altitude !== undefined) point.altitude = record.altitude;
    if (hr !== undefined) point.hearRate = hr;
    points.push(point);
  }

  const samples: SplitSeriesPoint[] =
    firstMs === null
      ? []
      : distanceSamples.map((entry) => {
          const point: SplitSeriesPoint = {
            t: Math.round((entry.epochMs - firstMs) / 1000),
            distance: entry.distanceM,
          };
          if (entry.hr !== undefined) point.hearRate = entry.hr;
          return point;
        });

  const hrSeries: HrSample[] | undefined =
    firstMs === null || hrSamples.length === 0
      ? undefined
      : hrSamples.map((entry) => ({
          t: Math.round((entry.epochMs - firstMs) / 1000),
          hearRate: entry.hearRate,
        }));

  if (points.length >= MIN_POINTS) {
    let startMs = Infinity;
    for (const point of points) {
      if (point.epochMs !== null && point.epochMs < startMs) {
        startMs = point.epochMs;
      }
    }
    const normalized: TrackPoint[] = points.map((point) => {
      const trackPoint: TrackPoint = {
        t: Math.round(((point.epochMs ?? startMs) - startMs) / 1000),
        lat: point.lat,
        lon: point.lon,
      };
      if (point.altitude !== undefined) trackPoint.altitude = point.altitude;
      if (point.hearRate !== undefined) trackPoint.hearRate = point.hearRate;
      return trackPoint;
    });
    const route = withCumulativeDistance(normalized);
    const last = route[route.length - 1];
    const distanceM = Math.round(last.distance ?? 0);
    const durationSec = Math.round(last.t);
    if (distanceM <= 0) {
      return {
        ok: false,
        error: "This file doesn't contain a measurable route.",
      };
    }
    const { gainM, minM } = elevationStats(route);
    const { avg, max } = heartRateStats(route);
    return {
      ok: true,
      preview: {
        source: "fit",
        fileName: file.name,
        suggestedName: fileNameStem(file.name),
        suggestedSport: sportHint.sport,
        sportConfident: sportHint.confident,
        route,
        startedAt: sessionStartMs ?? startMs,
        durationSec,
        distanceM,
        elevationGainM: gainM,
        elevationMinM: minM,
        avgHr: avg ?? session?.avgHeartRate,
        maxHr: max ?? session?.maxHeartRate,
        calories: session?.totalCalories,
        splits: computeSplits(route, sportHint.sport),
        pointCount: route.length,
      },
    };
  }

  let durationSec = 0;
  const sessionDuration = session?.totalTimerTime ?? session?.totalElapsedTime;
  if (sessionDuration !== undefined && sessionDuration > 0) {
    durationSec = Math.round(sessionDuration);
  } else if (firstMs !== null && lastMs !== null && lastMs > firstMs) {
    durationSec = Math.round((lastMs - firstMs) / 1000);
  }
  if (durationSec <= 0) {
    return { ok: false, error: "This file has no timing data." };
  }

  const startedAt = sessionStartMs ?? firstMs;
  if (startedAt === null) {
    return { ok: false, error: "This file has no timing data." };
  }

  const distanceM = Math.round(session?.totalDistance ?? lastDistanceM);
  if (distanceM <= 0) {
    return { ok: false, error: "No route data found in this file." };
  }

  const avgHr =
    session?.avgHeartRate ??
    (hrCount > 0 ? Math.round(hrSum / hrCount) : undefined);
  const maxHr = session?.maxHeartRate ?? (hrMax > 0 ? hrMax : undefined);

  return {
    ok: true,
    preview: {
      source: "fit",
      fileName: file.name,
      suggestedName: fileNameStem(file.name),
      suggestedSport: sportHint.sport,
      sportConfident: sportHint.confident,
      route: [],
      startedAt,
      durationSec,
      distanceM,
      elevationGainM: 0,
      avgHr,
      maxHr,
      calories: session?.totalCalories,
      splits: computeSplits(samples, sportHint.sport),
      samples,
      hrSeries,
      pointCount: timedRecords,
    },
  };
}

export async function parseActivityFile(
  file: File
): Promise<ImportParseResult> {
  if (file.size > MAX_FILE_BYTES) {
    const mb = Math.round(MAX_FILE_BYTES / (1024 * 1024));
    return { ok: false, error: `That file is too large (${mb} MB max).` };
  }
  if (file.name.toLowerCase().endsWith(".fit")) {
    return parseFitFile(file);
  }

  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: "Couldn't read this file." };
  }

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text, "application/xml");
  } catch {
    return {
      ok: false,
      error: "Couldn't read this file — it isn't a valid GPX or TCX export.",
    };
  }
  const format = detectFormat(doc);
  if (hasParseError(doc) || !format) {
    return {
      ok: false,
      error: "Couldn't read this file — it isn't a valid GPX or TCX export.",
    };
  }

  const rawPoints =
    format === "gpx" ? parseGpxPoints(doc) : parseTcxPoints(doc);
  if (rawPoints.length < MIN_POINTS) {
    return { ok: false, error: "No route data found in this file." };
  }

  const timed: { point: RawPoint; epochMs: number }[] = [];
  for (const point of rawPoints) {
    if (point.epochMs !== null) timed.push({ point, epochMs: point.epochMs });
  }
  if (timed.length < MIN_POINTS) {
    return { ok: false, error: "This file has no timing data." };
  }

  let startMs = Infinity;
  for (const entry of timed) {
    if (entry.epochMs < startMs) startMs = entry.epochMs;
  }

  const normalized: TrackPoint[] = timed.map(({ point, epochMs }) => {
    const trackPoint: TrackPoint = {
      t: Math.round((epochMs - startMs) / 1000),
      lat: point.lat,
      lon: point.lon,
    };
    if (point.altitude !== undefined) trackPoint.altitude = point.altitude;
    if (point.hearRate !== undefined) trackPoint.hearRate = point.hearRate;
    return trackPoint;
  });

  const route = withCumulativeDistance(normalized);
  const last = route[route.length - 1];
  const distanceM = Math.round(last.distance ?? 0);
  const durationSec = Math.round(last.t);
  if (distanceM <= 0) {
    return {
      ok: false,
      error: "This file doesn't contain a measurable route.",
    };
  }

  const { gainM, minM } = elevationStats(route);
  const { avg, max } = heartRateStats(route);
  const sportHint = format === "gpx" ? gpxSportHint(doc) : tcxSportHint(doc);
  const suggestedName =
    (format === "gpx" ? textOf(firstLocalName(doc, "name")) : undefined) ??
    fileNameStem(file.name);

  return {
    ok: true,
    preview: {
      source: format,
      fileName: file.name,
      suggestedName,
      suggestedSport: sportHint.sport,
      sportConfident: sportHint.confident,
      route,
      startedAt: startMs,
      durationSec,
      distanceM,
      elevationGainM: gainM,
      elevationMinM: minM,
      avgHr: avg,
      maxHr: max,
      splits: computeSplits(route, sportHint.sport),
      pointCount: route.length,
    },
  };
}

export function buildImportedActivity(
  preview: ImportPreview,
  overrides: { name: string; sport: Sport }
): Activity {
  const now = Date.now();
  const name = overrides.name.trim();
  const sport = overrides.sport;
  return {
    uuid: crypto.randomUUID(),
    sport,
    name: name || undefined,
    startedAt: preview.startedAt,
    durationSec: preview.durationSec,
    distanceM: preview.distanceM,
    elevationGainM: preview.elevationGainM,
    elevationMinM: preview.elevationMinM,
    avgHr: preview.avgHr,
    maxHr: preview.maxHr,
    calories:
      preview.calories ??
      Math.round((preview.durationSec / 60) * KCAL_PER_MIN[sport]),
    route: preview.route,
    splits:
      preview.route.length >= 2
        ? computeSplits(preview.route, sport)
        : computeSplits(preview.samples ?? [], sport),
    hrSeries: preview.hrSeries,
    source: preview.source,
    createdAt: now,
    updatedAt: now,
  };
}
