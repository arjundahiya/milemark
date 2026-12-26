"use client";

import { DatabaseBackup, X } from "lucide-react";
import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { downloadJson, isBackupStale } from "@/lib/backup";
import { Button } from "@/components/ui/button";

export function BackupNudge() {
  const { data: activities, loading: activitiesLoading } = useLiveQuery(() =>
    db.activities.toArray()
  );
  const { data: settings, loading: settingsLoading } = useLiveQuery(() =>
    db.settings.get("settings")
  );

  async function handleExport() {
    if (!activities) return;
    downloadJson(activities);
    await db.settings.update("settings", { lastBackupAt: Date.now() });
  }

  async function handleDismiss() {
    await db.settings.update("settings", {
      backupNudgeDismissedAt: Date.now(),
    });
  }

  if (activitiesLoading || settingsLoading || !settings) return null;
  if (!activities || activities.length === 0) return null;
  if (settings.backupNudgeDismissedAt !== undefined) return null;
  if (!isBackupStale(settings.lastBackupAt)) return null;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <DatabaseBackup
          className="mt-0.5 size-5 shrink-0 text-amber-500"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold">Back up your data</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Activities are stored only in this browser. Export a JSON backup in
            case you clear site data or move to a new device.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" className="rounded-full" onClick={handleExport}>
          Export backup
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="rounded-full"
          onClick={handleDismiss}
        >
          <X aria-hidden="true" />
          Dismiss
        </Button>
      </div>
    </section>
  );
}