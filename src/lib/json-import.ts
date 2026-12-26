import {
  db,
  type Activity,
  type ActivitySource,
  type Sport,
} from "./db";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const SPORTS: readonly Sport[] = ["run", "ride", "walk", "swim", "row"];
const SOURCES: readonly ActivitySource[] = [
  "manual",
  "gpx",
  "tcx",
  "fit",
  "demo",
];

export interface JsonImportRow {
  activity: Activity;
  duplicate: boolean;
}

export interface JsonImportPreview {
  fileName: string;
  exportedAt: number | null;
  rows: JsonImportRow[];
  newCount: number;
  duplicateCount: number;
}

export type JsonImportResult =
  | { ok: true; preview: JsonImportPreview }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isTrackPointLike(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    finiteNumber(value.t) !== null &&
    finiteNumber(value.lat) !== null &&
    finiteNumber(value.lon) !== null
  );
}

function isSplitLike(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    finiteNumber(value.index) !== null &&
    finiteNumber(value.distanceM) !== null &&
    finiteNumber(value.durationSec) !== null
  );
}

function isHrSampleLike(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    finiteNumber(value.t) !== null &&
    finiteNumber(value.hearRate) !== null
  );
}

function validateActivity(raw: unknown): Activity | null {
  if (!isRecord(raw)) return null;
  const uuid = typeof raw.uuid === "string" && raw.uuid.trim() ? raw.uuid : null;
  const sport = SPORTS.find((option) => option === raw.sport);
  const source = SOURCES.find((option) => option === raw.source);
  const startedAt = finiteNumber(raw.startedAt);
  const durationSec = finiteNumber(raw.durationSec);
  const distanceM = finiteNumber(raw.distanceM);
  const elevationGainM = finiteNumber(raw.elevationGainM);
  const createdAt = finiteNumber(raw.createdAt);
  const updatedAt = finiteNumber(raw.updatedAt);
  if (!uuid || !sport || !source) return null;
  if (startedAt === null || durationSec === null || distanceM === null) {
    return null;
  }
  if (elevationGainM === null || createdAt === null || updatedAt === null) {
    return null;
  }
  if (durationSec < 0 || distanceM < 0) return null;
  if (!Array.isArray(raw.route) || !raw.route.every(isTrackPointLike)) {
    return null;
  }
  if (!Array.isArray(raw.splits) || !raw.splits.every(isSplitLike)) {
    return null;
  }
  if (
    raw.hrSeries !== undefined &&
    (!Array.isArray(raw.hrSeries) || !raw.hrSeries.every(isHrSampleLike))
  ) {
    return null;
  }
  const activity: Activity = {
    uuid,
    sport,
    source,
    startedAt,
    durationSec,
    distanceM,
    elevationGainM,
    route: raw.route as Activity["route"],
    splits: raw.splits as Activity["splits"],
    createdAt,
    updatedAt,
  };
  if (typeof raw.name === "string" && raw.name.trim()) activity.name = raw.name;
  const elevationMinM = finiteNumber(raw.elevationMinM);
  if (elevationMinM !== null) activity.elevationMinM = elevationMinM;
  const avgHr = finiteNumber(raw.avgHr);
  if (avgHr !== null) activity.avgHr = avgHr;
  const maxHr = finiteNumber(raw.maxHr);
  if (maxHr !== null) activity.maxHr = maxHr;
  const calories = finiteNumber(raw.calories);
  if (calories !== null) activity.calories = calories;
  if (typeof raw.notes === "string" && raw.notes.trim()) {
    activity.notes = raw.notes;
  }
  if (Array.isArray(raw.hrSeries)) {
    activity.hrSeries = raw.hrSeries as Activity["hrSeries"];
  }
  return activity;
}

export async function parseJsonExport(file: File): Promise<JsonImportResult> {
  if (file.size > MAX_FILE_BYTES) {
    const mb = Math.round(MAX_FILE_BYTES / (1024 * 1024));
    return { ok: false, error: `That file is too large (${mb} MB max).` };
  }
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, error: "Couldn't read this file." };
  }
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return { ok: false, error: "Couldn't read this file — it isn't valid JSON." };
  }
  const notAMilemarkExport =
    "This isn't a Milemark export — it doesn't contain an activities list.";
  if (!isRecord(payload)) {
    return { ok: false, error: notAMilemarkExport };
  }
  if (payload.app !== undefined && payload.app !== "milemark") {
    return { ok: false, error: notAMilemarkExport };
  }
  if (payload.version !== undefined && payload.version !== 1) {
    return {
      ok: false,
      error:
        "This export was made by a different version of Milemark and can't be imported.",
    };
  }
  const rawActivities = payload.activities;
  if (!Array.isArray(rawActivities)) {
    return { ok: false, error: notAMilemarkExport };
  }
  if (rawActivities.length === 0) {
    return { ok: false, error: "No activities found in this file." };
  }

  const rows: JsonImportRow[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < rawActivities.length; i += 1) {
    const activity = validateActivity(rawActivities[i]);
    if (!activity) {
      return {
        ok: false,
        error: `Activity ${i + 1} in this file is missing required data or has an invalid value.`,
      };
    }
    if (seen.has(activity.uuid)) continue;
    seen.add(activity.uuid);
    rows.push({ activity, duplicate: false });
  }

  const exportedAt =
    typeof payload.exportedAt === "string"
      ? Date.parse(payload.exportedAt)
      : Number.NaN;

  const uuids = rows.map((row) => row.activity.uuid);
  const existing = new Set<string>();
  await db.transaction("r", db.activities, async () => {
    await db.activities
      .where("uuid")
      .anyOf(uuids)
      .each((row) => {
        existing.add(row.uuid);
      });
  });
  for (const row of rows) {
    if (existing.has(row.activity.uuid)) row.duplicate = true;
  }

  const duplicateCount = rows.filter((row) => row.duplicate).length;
  return {
    ok: true,
    preview: {
      fileName: file.name,
      exportedAt: Number.isFinite(exportedAt) ? exportedAt : null,
      rows,
      newCount: rows.length - duplicateCount,
      duplicateCount,
    },
  };
}

export async function saveJsonImport(
  preview: JsonImportPreview,
): Promise<number> {
  const fresh = preview.rows
    .filter((row) => !row.duplicate)
    .map((row) => row.activity);
  if (fresh.length === 0) return 0;
  let imported = 0;
  await db.transaction("rw", db.activities, async () => {
    const existing = new Set<string>();
    const uuids = fresh.map((activity) => activity.uuid);
    await db.activities
      .where("uuid")
      .anyOf(uuids)
      .each((row) => {
        existing.add(row.uuid);
      });
    const toAdd = fresh.filter((activity) => !existing.has(activity.uuid));
    await db.activities.bulkAdd(toAdd);
    imported = toAdd.length;
  });
  return imported;
}
