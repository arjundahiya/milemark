import { db } from "./db";
import { MI_M, type Units } from "./format";

const MAX_GOAL_KM = 1000;

export function mondayOfWeek(date: Date = new Date()): Date {
  const day = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - day);
}

export function weekStartKey(date: Date = new Date()): string {
  const monday = mondayOfWeek(date);
  const month = String(monday.getMonth() + 1).padStart(2, "0");
  const day = String(monday.getDate()).padStart(2, "0");
  return `${monday.getFullYear()}-${month}-${day}`;
}

export function weekBounds(weekKey: string): { startMs: number; endMs: number } {
  const [year, month, day] = weekKey.split("-").map(Number);
  return {
    startMs: new Date(year, month - 1, day).getTime(),
    endMs: new Date(year, month - 1, day + 7).getTime(),
  };
}

export const GOAL_PRESETS: Record<Units, number[]> = {
  metric: [10, 25, 50],
  imperial: [5, 10, 20],
};

export interface GoalParse {
  ok: boolean;
  meters: number;
  error: string | null;
}

export function parseGoalInput(raw: string, units: Units): GoalParse {
  const unit = units === "imperial" ? "mi" : "km";
  const normalized = raw.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    return {
      ok: false,
      meters: 0,
      error:
        units === "imperial"
          ? "Enter a target in miles, e.g. 15."
          : "Enter a target in kilometres, e.g. 25.",
    };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return { ok: false, meters: 0, error: `Target must be greater than 0 ${unit}.` };
  }
  const meters = units === "imperial" ? value * MI_M : value * 1000;
  if (meters > MAX_GOAL_KM * 1000) {
    const maxDisplay =
      units === "imperial"
        ? Math.round((MAX_GOAL_KM * 1000) / MI_M)
        : MAX_GOAL_KM;
    return { ok: false, meters: 0, error: `Target can't exceed ${maxDisplay} ${unit}.` };
  }
  return { ok: true, meters: Math.round(meters), error: null };
}

export function goalTargetInputValue(meters: number, units: Units): string {
  const value = units === "imperial" ? meters / MI_M : meters / 1000;
  return value.toFixed(2).replace(/\.?0+$/, "");
}

export async function saveGoal(
  weekKey: string,
  targetDistanceM: number
): Promise<void> {
  const existing = await db.goals
    .where("weekStart")
    .equals(weekKey)
    .first();
  if (existing) {
    await db.goals.put({ ...existing, targetDistanceM });
  } else {
    await db.goals.add({ weekStart: weekKey, targetDistanceM });
  }
}

export interface GoalProgress {
  pct: number;
  remainingM: number;
  reached: boolean;
}

export function goalProgress(
  weekDistanceM: number,
  targetDistanceM: number
): GoalProgress {
  const pct =
    targetDistanceM > 0
      ? Math.min(100, (weekDistanceM / targetDistanceM) * 100)
      : 0;
  return {
    pct,
    remainingM: Math.max(0, targetDistanceM - weekDistanceM),
    reached: weekDistanceM >= targetDistanceM,
  };
}