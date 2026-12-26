import type { Activity } from "./db";
import { buildCsv, csvFileName } from "./csv-export";

const BACKUP_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000;

export function isBackupStale(lastBackupAt: number | undefined): boolean {
  return (
    lastBackupAt === undefined ||
    Date.now() - lastBackupAt > BACKUP_THRESHOLD_MS
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadJson(activities: Activity[]) {
  const payload = {
    app: "milemark",
    version: 1,
    exportedAt: new Date().toISOString(),
    activities,
  };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    }),
    `milemark-activities-${new Date().toISOString().slice(0, 10)}.json`
  );
}

export function downloadCsv(activities: Activity[]) {
  downloadBlob(
    new Blob([buildCsv(activities)], { type: "text/csv;charset=utf-8" }),
    csvFileName()
  );
}