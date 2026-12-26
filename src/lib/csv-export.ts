import type { Activity } from "./db";
import { SPORT_LABEL } from "./format";

const CSV_HEADERS = [
  "Date",
  "Time",
  "Sport",
  "Name",
  "Distance (km)",
  "Duration (s)",
  "Elevation (m)",
  "Avg HR (bpm)",
  "Max HR (bpm)",
  "Calories",
  "Source",
  "Notes",
];

function csvField(value: string | number | undefined): string {
  if (value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function localDateParts(startedAt: number): { date: string; time: string } {
  const d = new Date(startedAt);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { date, time };
}

export function buildCsv(activities: Activity[]): string {
  const lines = [CSV_HEADERS.map(csvField).join(",")];
  for (const activity of activities) {
    const { date, time } = localDateParts(activity.startedAt);
    lines.push(
      [
        date,
        time,
        SPORT_LABEL[activity.sport],
        activity.name ?? "",
        (activity.distanceM / 1000).toFixed(2),
        activity.durationSec,
        activity.elevationGainM,
        activity.avgHr ?? "",
        activity.maxHr ?? "",
        activity.calories ?? "",
        activity.source,
        activity.notes ?? "",
      ]
        .map(csvField)
        .join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function csvFileName(): string {
  return `milemark-activities-${new Date().toISOString().slice(0, 10)}.csv`;
}