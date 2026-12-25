"use client";

import {
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { FileJson, Moon, RotateCcw, Sun, Monitor, Trash2, Upload } from "lucide-react";
import { db, type Activity } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { clearDemoData } from "@/lib/demo";
import type { Units } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const emptySubscribe = () => () => {};

type ThemeChoice = "light" | "dark" | "system";

const THEME_CHOICES: { value: ThemeChoice; label: ReactNode }[] = [
  {
    value: "light",
    label: (
      <>
        <Sun className="size-3.5" aria-hidden="true" />
        Light
      </>
    ),
  },
  {
    value: "dark",
    label: (
      <>
        <Moon className="size-3.5" aria-hidden="true" />
        Dark
      </>
    ),
  },
  {
    value: "system",
    label: (
      <>
        <Monitor className="size-3.5" aria-hidden="true" />
        System
      </>
    ),
  },
];

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card px-5 py-4">
      <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function PillGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function downloadJson(activities: Activity[]) {
  const payload = {
    app: "milemark",
    version: 1,
    exportedAt: new Date().toISOString(),
    activities,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `milemark-activities-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function SettingsPanel() {
  const { data: settings, loading } = useLiveQuery(() =>
    db.settings.get("settings")
  );
  const { data: activities } = useLiveQuery(() => db.activities.toArray());
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const units = settings?.units ?? "metric";
  const themeChoice: ThemeChoice =
    mounted && theme ? (theme as ThemeChoice) : "dark";

  async function handleUnits(next: Units) {
    if (!settings) return;
    await db.settings.update("settings", { units: next });
  }

  async function handleExport() {
    const all = await db.activities.toArray();
    downloadJson(all);
  }

  async function handleResetDemo() {
    await clearDemoData();
    window.location.reload();
  }

  async function handleDeleteAll() {
    setDeleting(true);
    try {
      await db.activities.clear();
    } finally {
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SectionCard
        title="Units"
        description="Distances, paces and elevation are shown in your preferred units."
      >
        <PillGroup
          label="Units"
          value={units}
          options={[
            { value: "metric", label: "Metric · km, m" },
            { value: "imperial", label: "Imperial · mi, ft" },
          ]}
          onChange={handleUnits}
        />
      </SectionCard>

      <SectionCard
        title="Appearance"
        description="Applies instantly and is remembered on this device."
      >
        <PillGroup
          label="Theme"
          value={themeChoice}
          options={THEME_CHOICES}
          onChange={setTheme}
        />
      </SectionCard>

      <SectionCard
        title="Data"
        description="Everything is stored locally in this browser. Export a backup before clearing anything."
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="rounded-full"
            onClick={handleExport}
          >
            <FileJson aria-hidden="true" />
            Export JSON
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/import">
              <Upload aria-hidden="true" />
              Import GPX / TCX
            </Link>
          </Button>
          <Button
            variant="outline"
            className="rounded-full"
            onClick={handleResetDemo}
          >
            <RotateCcw aria-hidden="true" />
            Reset demo data
          </Button>
          <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <Button
              variant="destructive"
              className="rounded-full"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 aria-hidden="true" />
              Delete all activities
            </Button>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete all activities?</DialogTitle>
                <DialogDescription>
                  This removes every activity from this browser, including
                  demo data. Units and theme are kept. This can&apos;t be
                  undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="ghost"
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAll}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete all"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        {activities && (
          <p className="mt-3 text-xs text-muted-foreground">
            {activities.length === 0
              ? "No activities stored yet."
              : `${activities.length.toLocaleString("en-GB")} ${
                  activities.length === 1 ? "activity" : "activities"
                } stored locally.`}
          </p>
        )}
      </SectionCard>
    </div>
  );
}
