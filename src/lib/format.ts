import type { Sport } from "./db";

export type Units = "metric" | "imperial";

export const MI_M = 1609.344;
export const M_PER_FT = 0.3048;

const grouped = new Intl.NumberFormat("en-GB");

export function formatDistance(meters: number, units: Units): string {
  if (units === "imperial") {
    const miles = meters / MI_M;
    if (miles >= 10) return `${miles.toFixed(1)} mi`;
    if (miles >= 1) return `${miles.toFixed(2)} mi`;
    return `${grouped.format(Math.round(meters / M_PER_FT))} ft`;
  }
  if (meters >= 10000) return `${(meters / 1000).toFixed(1)} km`;
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

export function formatPace(
  secPerMeter: number | undefined,
  units: Units
): string {
  if (!secPerMeter || !Number.isFinite(secPerMeter) || secPerMeter <= 0) {
    return "—";
  }
  const secPerUnit = secPerMeter * (units === "imperial" ? MI_M : 1000);
  const minutes = Math.floor(secPerUnit / 60);
  const seconds = Math.round(secPerUnit % 60);
  const suffix = units === "imperial" ? "/mi" : "/km";
  if (seconds === 60) return `${minutes + 1}:00 ${suffix}`;
  return `${minutes}:${String(seconds).padStart(2, "0")} ${suffix}`;
}

export function formatRowPace(secPerMeter: number | undefined): string {
  if (!secPerMeter || !Number.isFinite(secPerMeter) || secPerMeter <= 0) {
    return "—";
  }
  const secPer500 = secPerMeter * 500;
  const minutes = Math.floor(secPer500 / 60);
  const seconds = Math.round(secPer500 % 60);
  if (seconds === 60) return `${minutes + 1}:00 /500m`;
  return `${minutes}:${String(seconds).padStart(2, "0")} /500m`;
}

export function formatPaceFor(
  sport: Sport,
  secPerMeter: number | undefined,
  units: Units
): string {
  if (sport === "row") return formatRowPace(secPerMeter);
  return formatPace(secPerMeter, units);
}

export function formatElevation(meters: number, units: Units): string {
  const value = units === "imperial" ? meters / M_PER_FT : meters;
  return `${grouped.format(Math.round(value))} ${units === "imperial" ? "ft" : "m"}`;
}

export function elevationValue(meters: number, units: Units): number {
  return units === "imperial" ? meters / M_PER_FT : meters;
}

export function formatDuration(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = Math.round(totalSec % 60);
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatDay(timestamp: number): string {
  const date = new Date(timestamp);
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMonthHeading(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

export const SPORT_LABEL: Record<Sport, string> = {
  run: "Run",
  ride: "Ride",
  walk: "Walk",
  swim: "Swim",
  row: "Row",
};