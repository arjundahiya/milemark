"use client";

import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { FileJson, FileSpreadsheet, Moon, RotateCcw, Sun, Monitor, Trash2, Upload } from "lucide-react";
import { db, type Settings } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { downloadCsv, downloadJson } from "@/lib/backup";
import { clearDemoData } from "@/lib/demo";
import { HR_ZONES } from "@/lib/hr-zones";
import type { Units } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function SettingsPanel() {
  const { data: settings, loading } = useLiveQuery(() =>
    db.settings.get("settings")
  );
  const { data: activities } = useLiveQuery(() => db.activities.toArray());
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [maxHrError, setMaxHrError] = useState<string | null>(null);

  const units = settings?.units ?? "metric";
  const themeChoice: ThemeChoice =
    mounted && theme ? (theme as ThemeChoice) : "dark";

  async function handleUnits(next: Units) {
    if (!settings) return;
    await db.settings.update("settings", { units: next });
  }

  async function handleSaveMaxHr(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = String(
      new FormData(event.currentTarget).get("maxHr") ?? ""
    ).trim();
    const value = Number(raw);
    if (!/^\d+$/.test(raw) || value < 100 || value > 230) {
      setMaxHrError("Enter a whole number between 100 and 230 bpm.");
      return;
    }
    setMaxHrError(null);
    await db.settings.update("settings", { maxHr: value });
  }

  async function handleClearMaxHr() {
    const current = await db.settings.get("settings");
    if (!current) return;
    const next: Settings = { ...current };
    delete next.maxHr;
    await db.settings.put(next);
  }

  async function handleExport() {
    const all = await db.activities.toArray();
    downloadJson(all);
    await db.settings.update("settings", { lastBackupAt: Date.now() });
  }

  async function handleExportCsv() {
    const all = await db.activities.toArray();
    downloadCsv(all);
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
        title="Training zones"
        description="Set your maximum heart rate to shade heart-rate charts by zone and see how long you spent in each."
      >
        <form
          key={String(settings.maxHr ?? "")}
          className="flex flex-wrap items-end gap-2"
          onSubmit={handleSaveMaxHr}
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="settings-maxhr">Max heart rate</Label>
            <div className="relative w-36">
              <Input
                id="settings-maxhr"
                name="maxHr"
                inputMode="numeric"
                defaultValue={
                  settings.maxHr !== undefined ? String(settings.maxHr) : ""
                }
                placeholder="e.g. 190"
                className="pr-10"
                aria-invalid={maxHrError ? true : undefined}
                aria-describedby={maxHrError ? "settings-maxhr-error" : undefined}
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                bpm
              </span>
            </div>
          </div>
          <Button type="submit" variant="outline" className="rounded-full">
            Save
          </Button>
          {settings.maxHr !== undefined && (
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              onClick={handleClearMaxHr}
            >
              Clear
            </Button>
          )}
        </form>
        {maxHrError && (
          <p
            id="settings-maxhr-error"
            className="mt-2 text-xs text-destructive"
          >
            {maxHrError}
          </p>
        )}
        <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5">
          {HR_ZONES.map((zone) => (
            <span
              key={zone.id}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: zone.color }}
                aria-hidden="true"
              />
              {zone.shortLabel} {zone.label} ·{" "}
              {zone.maxPct === null
                ? `${zone.minPct}%+`
                : `${zone.minPct}–${zone.maxPct}%`}
            </span>
          ))}
        </div>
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
          <Button
            variant="outline"
            className="rounded-full"
            onClick={handleExportCsv}
          >
            <FileSpreadsheet aria-hidden="true" />
            Export CSV
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/import">
              <Upload aria-hidden="true" />
              Import data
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
