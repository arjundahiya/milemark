import {
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  MI_M,
  M_PER_FT,
  type Units,
} from "./format";
import { KCAL_PER_MIN } from "./demo";
import { computeSplits } from "./stats";
import type { Activity, Sport } from "./db";

const MAX_DISTANCE_KM = 1000;
const MAX_DURATION_SEC = 48 * 3600;
const MAX_ELEVATION_M = 10000;
const MAX_NAME_LENGTH = 80;
const MAX_NOTES_LENGTH = 500;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const DURATION_PATTERN = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/;

export interface ActivityDraft {
  sport: Sport;
  name: string;
  date: string;
  time: string;
  distance: string;
  duration: string;
  elevation: string;
  notes: string;
}

export type DraftFieldError =
  | "name"
  | "date"
  | "time"
  | "distance"
  | "duration"
  | "elevation"
  | "notes";

export type DraftErrors = Partial<Record<DraftFieldError, string>>;

export interface ValidationResult {
  errors: DraftErrors;
  activity: Activity | null;
}

export interface DraftPreview {
  pace: string;
  distance: string;
  duration: string;
  calories: number;
  elevation: string | null;
}

export function parseDateField(
  text: string
): { year: number; month: number; day: number } | null {
  const match = DATE_PATTERN.exec(text.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseTimeField(
  text: string
): { hours: number; minutes: number } | null {
  const match = TIME_PATTERN.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

export function composeStartedAt(
  date: { year: number; month: number; day: number },
  time: { hours: number; minutes: number }
): number {
  return new Date(
    date.year,
    date.month - 1,
    date.day,
    time.hours,
    time.minutes
  ).getTime();
}

export function parseDistanceValue(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function distanceToMeters(value: number, units: Units): number {
  return units === "imperial" ? value * MI_M : value * 1000;
}

function elevationToMeters(value: number, units: Units): number {
  return units === "imperial" ? value * M_PER_FT : value;
}

export function parseDurationSec(text: string): number | null {
  const match = DURATION_PATTERN.exec(text.trim());
  if (!match) return null;
  if (match[3] === undefined) {
    return Number(match[1]) * 60 + Number(match[2]);
  }
  return (
    Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
  );
}

export function parseElevationValue(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

export function draftPreview(
  draft: ActivityDraft,
  units: Units
): DraftPreview | null {
  const distanceValue = parseDistanceValue(draft.distance);
  const durationSec = parseDurationSec(draft.duration);
  if (
    distanceValue === null ||
    durationSec === null ||
    distanceValue <= 0 ||
    durationSec <= 0
  ) {
    return null;
  }
  const distanceM = distanceToMeters(distanceValue, units);
  const elevationText = draft.sport === "row" ? "" : draft.elevation.trim();
  const elevationParsed = elevationText
    ? parseElevationValue(elevationText)
    : null;
  return {
    pace: formatPaceFor(draft.sport, durationSec / distanceM, units),
    distance: formatDistance(distanceM, units),
    duration: formatDuration(durationSec),
    calories: Math.round((durationSec / 60) * KCAL_PER_MIN[draft.sport]),
    elevation:
      elevationParsed !== null
        ? formatElevation(elevationToMeters(elevationParsed, units), units)
        : null,
  };
}

export function validateDraft(
  draft: ActivityDraft,
  units: Units
): ValidationResult {
  const errors: DraftErrors = {};

  const name = draft.name.trim();
  if (name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }

  const date = parseDateField(draft.date);
  if (!date) errors.date = "Enter a valid date.";
  const time = parseTimeField(draft.time);
  if (!time) errors.time = "Enter a valid time.";
  let startedAt = 0;
  if (date && time) {
    startedAt = composeStartedAt(date, time);
    if (startedAt > Date.now()) {
      errors.date = "This activity can't start in the future.";
    }
  }

  const distanceUnit = units === "imperial" ? "mi" : "km";
  const distanceValue = parseDistanceValue(draft.distance);
  if (distanceValue === null) {
    errors.distance =
      units === "imperial"
        ? "Enter a distance in miles, e.g. 6.5."
        : "Enter a distance in kilometres, e.g. 10.5.";
  } else if (distanceValue <= 0) {
    errors.distance = `Distance must be greater than 0 ${distanceUnit}.`;
  } else if (distanceToMeters(distanceValue, units) > MAX_DISTANCE_KM * 1000) {
    const maxDisplay =
      units === "imperial"
        ? Math.round((MAX_DISTANCE_KM * 1000) / MI_M)
        : MAX_DISTANCE_KM;
    errors.distance = `Distance can't exceed ${maxDisplay} ${distanceUnit}.`;
  }

  const durationSec = parseDurationSec(draft.duration);
  if (durationSec === null) {
    errors.duration = "Use M:SS or H:MM:SS, e.g. 45:00 or 1:02:30.";
  } else if (durationSec <= 0) {
    errors.duration = "Duration must be greater than zero.";
  } else if (durationSec > MAX_DURATION_SEC) {
    errors.duration = "Duration can't exceed 48 hours.";
  }

  let elevationM = 0;
  const elevationUnit = units === "imperial" ? "ft" : "m";
  const maxElevation =
    units === "imperial"
      ? Math.round(MAX_ELEVATION_M / M_PER_FT)
      : MAX_ELEVATION_M;
  const elevationText = draft.sport === "row" ? "" : draft.elevation.trim();
  if (elevationText) {
    const parsed = parseElevationValue(elevationText);
    if (parsed === null) {
      errors.elevation = `Elevation must be a whole number of ${
        units === "imperial" ? "feet" : "metres"
      }.`;
    } else if (parsed > maxElevation) {
      errors.elevation = `Elevation must be ${maxElevation.toLocaleString("en-GB")} ${elevationUnit} or less.`;
    } else {
      elevationM = elevationToMeters(parsed, units);
    }
  }

  const notes = draft.notes.trim();
  if (notes.length > MAX_NOTES_LENGTH) {
    errors.notes = `Notes must be ${MAX_NOTES_LENGTH} characters or fewer.`;
  }

  if (
    Object.keys(errors).length > 0 ||
    distanceValue === null ||
    durationSec === null
  ) {
    return { errors, activity: null };
  }

  const now = Date.now();
  const activity: Activity = {
    uuid: crypto.randomUUID(),
    sport: draft.sport,
    name: name || undefined,
    startedAt,
    durationSec,
    distanceM: Math.round(distanceToMeters(distanceValue, units)),
    elevationGainM: elevationM,
    calories: Math.round((durationSec / 60) * KCAL_PER_MIN[draft.sport]),
    route: [],
    splits: [],
    source: "manual",
    notes: notes || undefined,
    createdAt: now,
    updatedAt: now,
  };
  return { errors: {}, activity };
}

function draftNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

export function activityToDraft(
  activity: Activity,
  units: Units
): ActivityDraft {
  const start = new Date(activity.startedAt);
  const month = String(start.getMonth() + 1).padStart(2, "0");
  const day = String(start.getDate()).padStart(2, "0");
  const hours = String(start.getHours()).padStart(2, "0");
  const minutes = String(start.getMinutes()).padStart(2, "0");
  const distance =
    units === "imperial"
      ? activity.distanceM / MI_M
      : activity.distanceM / 1000;
  const elevation =
    units === "imperial"
      ? Math.round(activity.elevationGainM / M_PER_FT)
      : Math.round(activity.elevationGainM);
  return {
    sport: activity.sport,
    name: activity.name ?? "",
    date: `${start.getFullYear()}-${month}-${day}`,
    time: `${hours}:${minutes}`,
    distance: draftNumber(distance),
    duration: formatDuration(activity.durationSec),
    elevation: elevation > 0 ? String(elevation) : "",
    notes: activity.notes ?? "",
  };
}

export function applyDraft(
  existing: Activity,
  draft: ActivityDraft,
  units: Units
): ValidationResult {
  const { errors, activity } = validateDraft(draft, units);
  if (!activity) return { errors, activity: null };
  return {
    errors: {},
    activity: {
      ...activity,
      id: existing.id,
      uuid: existing.uuid,
      source: existing.source,
      route: existing.route,
      splits:
        existing.route.length >= 2
          ? computeSplits(existing.route, activity.sport)
          : existing.splits,
      hrSeries: existing.hrSeries,
      elevationMinM: existing.elevationMinM,
      avgHr: existing.avgHr,
      maxHr: existing.maxHr,
      createdAt: existing.createdAt,
      updatedAt: Date.now(),
    },
  };
}
