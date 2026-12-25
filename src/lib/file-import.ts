import {
  computeSplits,
  elevationStats,
  heartRateStats,
  withCumulativeDistance,
} from "./stats";
import { KCAL_PER_MIN } from "./demo";
import type { Activity, Split, Sport, TrackPoint } from "./db";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MIN_POINTS = 2;

export type ImportFormat = "gpx" | "tcx";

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
  splits: Split[];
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

export async function parseActivityFile(
  file: File
): Promise<ImportParseResult> {
  if (file.size > MAX_FILE_BYTES) {
    const mb = Math.round(MAX_FILE_BYTES / (1024 * 1024));
    return { ok: false, error: `That file is too large (${mb} MB max).` };
  }
  if (file.name.toLowerCase().endsWith(".fit")) {
    return {
      ok: false,
      error:
        "FIT files aren't supported yet — export as GPX or TCX and try again.",
    };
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
    calories: Math.round((preview.durationSec / 60) * KCAL_PER_MIN[sport]),
    route: preview.route,
    splits: computeSplits(preview.route, sport),
    source: preview.source,
    createdAt: now,
    updatedAt: now,
  };
}
