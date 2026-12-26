"use client";

import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useRouter } from "next/navigation";
import { db, type Sport } from "@/lib/db";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  formatTime,
  SPORT_LABEL,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import { computeSplits } from "@/lib/stats";
import { KCAL_PER_MIN } from "@/lib/demo";
import {
  buildImportedActivity,
  parseActivityFile,
  type ImportPreview,
} from "@/lib/file-import";
import {
  parseJsonExport,
  saveJsonImport,
  type JsonImportPreview,
} from "@/lib/json-import";
import { cn } from "@/lib/utils";
import { SportIcon } from "@/components/sport-icon";
import { RouteMap } from "@/components/activities/route-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileUp, FileWarning, LoaderCircle, Upload } from "lucide-react";

const SPORTS: Sport[] = ["run", "ride", "walk", "swim", "row"];
const calorieFormatter = new Intl.NumberFormat("en-GB");

type Status = "idle" | "parsing" | "ready" | "error";

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card px-4 py-3">
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="numeral mt-1 text-lg font-semibold tracking-tight">
        {value}
      </dd>
      {sub && (
        <dd className="numeral mt-0.5 text-xs text-muted-foreground">{sub}</dd>
      )}
    </div>
  );
}

export function ImportPanel() {
  const units = useUnits();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [jsonPreview, setJsonPreview] = useState<JsonImportPreview | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sport, setSport] = useState<Sport>("run");
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);

  const displaySplits = useMemo(
    () =>
      preview
        ? computeSplits(
            preview.route.length >= 2 ? preview.route : preview.samples ?? [],
            sport
          )
        : [],
    [preview, sport]
  );
  const displayCalories = useMemo(() => {
    if (!preview) return 0;
    return (
      preview.calories ??
      Math.round((preview.durationSec / 60) * KCAL_PER_MIN[sport])
    );
  }, [preview, sport]);

  function resetInput() {
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function reset() {
    setStatus("idle");
    setPreview(null);
    setJsonPreview(null);
    setError(null);
    setImportError(null);
    setName("");
    setSport("run");
    setDragging(false);
    setImporting(false);
    resetInput();
  }

  async function handleFile(file: File) {
    setStatus("parsing");
    setError(null);
    setPreview(null);
    setJsonPreview(null);
    if (file.name.toLowerCase().endsWith(".json")) {
      const result = await parseJsonExport(file);
      resetInput();
      if (!result.ok) {
        setError(result.error);
        setStatus("error");
        return;
      }
      setJsonPreview(result.preview);
      setStatus("ready");
      return;
    }
    const result = await parseActivityFile(file);
    resetInput();
    if (!result.ok) {
      setError(result.error);
      setStatus("error");
      return;
    }
    setPreview(result.preview);
    setName(result.preview.suggestedName);
    setSport(result.preview.suggestedSport);
    setStatus("ready");
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void handleFile(file);
  }

  async function handleImport() {
    if (!preview) return;
    setImporting(true);
    setImportError(null);
    const activity = buildImportedActivity(preview, { name, sport });
    try {
      await db.activities.add(activity);
      router.push(`/activities/${activity.uuid}`);
    } catch {
      setImporting(false);
      setImportError(
        "Couldn't save this activity. Browser storage may be unavailable or full."
      );
    }
  }

  async function handleJsonImport() {
    if (!jsonPreview) return;
    setImporting(true);
    setImportError(null);
    try {
      await saveJsonImport(jsonPreview);
      router.push("/activities");
    } catch {
      setImporting(false);
      setImportError(
        "Couldn't save these activities. Browser storage may be unavailable or full."
      );
    }
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".gpx,.tcx,.json,.fit"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={onInputChange}
      />

      {status === "idle" && (
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          className={cn(
            "flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-8 py-20 text-center transition-colors",
            dragging
              ? "border-primary bg-primary/5"
              : "border-border/70"
          )}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Upload className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold tracking-tight">
              Drop a file to import
            </h2>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
              Drag a GPX, TCX, FIT or Milemark JSON file here, or browse for
              one. We&apos;ll preview everything before saving — GPX, TCX and
              FIT add a single activity, a JSON backup restores your whole
              history.
            </p>
          </div>
          <Button
            className="rounded-full"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp aria-hidden="true" />
            Browse files
          </Button>
        </div>
      )}

      {status === "parsing" && (
        <div
          role="status"
          className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border/60 bg-card px-8 py-20 text-center"
        >
          <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Reading file…</p>
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-8 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <FileWarning className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold tracking-tight">
              Couldn&apos;t import that file
            </h2>
            <p
              role="alert"
              className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground"
            >
              {error}
            </p>
          </div>
          <Button variant="outline" className="rounded-full" onClick={reset}>
            Try another file
          </Button>
        </div>
      )}

      {status === "ready" && jsonPreview && (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="rounded-full">
                  JSON
                </Badge>
                <span className="max-w-48 truncate text-xs text-muted-foreground">
                  {jsonPreview.fileName}
                </span>
              </div>
              {jsonPreview.exportedAt !== null && (
                <span className="numeral text-xs text-muted-foreground">
                  Exported {formatDay(jsonPreview.exportedAt)}
                </span>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4">
              <Stat label="Activities" value={String(jsonPreview.rows.length)} />
              <Stat label="New" value={String(jsonPreview.newCount)} />
              <Stat
                label="Already saved"
                value={String(jsonPreview.duplicateCount)}
              />
              <Stat
                label="Total distance"
                value={formatDistance(
                  jsonPreview.rows.reduce(
                    (total, row) => total + row.activity.distanceM,
                    0
                  ),
                  units
                )}
              />
            </dl>
            <ul className="max-h-72 divide-y divide-border/60 overflow-y-auto border-t border-border/60">
              {jsonPreview.rows.map((row) => (
                <li
                  key={row.activity.uuid}
                  className="flex items-center gap-3 px-5 py-2.5"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <SportIcon sport={row.activity.sport} className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {row.activity.name ?? SPORT_LABEL[row.activity.sport]}
                    </p>
                    <p className="numeral text-xs text-muted-foreground">
                      {formatDay(row.activity.startedAt)}
                    </p>
                  </div>
                  <span className="numeral shrink-0 text-sm">
                    {formatDistance(row.activity.distanceM, units)}
                  </span>
                  {row.duplicate && (
                    <Badge
                      variant="secondary"
                      className="shrink-0 rounded-full"
                    >
                      Saved
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {jsonPreview.newCount === 0 && (
            <p className="text-sm text-muted-foreground">
              Everything in this file is already in your history.
            </p>
          )}

          <div className="flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center">
            <Button variant="ghost" onClick={reset}>
              Choose another file
            </Button>
            <Button
              onClick={handleJsonImport}
              disabled={importing || jsonPreview.newCount === 0}
            >
              {importing
                ? "Importing…"
                : jsonPreview.newCount === 0
                  ? "Nothing to import"
                  : `Import ${jsonPreview.newCount} ${
                      jsonPreview.newCount === 1 ? "activity" : "activities"
                    }`}
            </Button>
          </div>
          {importError && (
            <p role="alert" className="text-sm text-destructive">
              {importError}
            </p>
          )}
        </div>
      )}

      {status === "ready" && preview && (
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="rounded-full">
                  {preview.source.toUpperCase()}
                </Badge>
                <span className="max-w-48 truncate text-xs text-muted-foreground">
                  {preview.fileName}
                </span>
              </div>
              <span className="numeral text-xs text-muted-foreground">
                {formatDay(preview.startedAt)} ·{" "}
                {formatTime(preview.startedAt)} ·{" "}
                {preview.pointCount.toLocaleString("en-GB")} points
              </span>
            </div>
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="import-name">Name</Label>
                <Input
                  id="import-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  placeholder="Activity name"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <p
                  id="import-sport-label"
                  className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Sport
                </p>
                <p className="text-xs text-muted-foreground">
                  {preview.sportConfident
                    ? "Detected from the file — adjust if it's wrong."
                    : "We couldn't detect the sport — pick one."}
                </p>
                <div
                  role="group"
                  aria-labelledby="import-sport-label"
                  className="flex flex-wrap gap-1.5"
                >
                  {SPORTS.map((option) => {
                    const active = sport === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSport(option)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <SportIcon sport={option} className="size-3.5" />
                        {SPORT_LABEL[option]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border/60 bg-card px-5 py-4">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat
                label="Distance"
                value={formatDistance(preview.distanceM, units)}
              />
              <Stat
                label="Duration"
                value={formatDuration(preview.durationSec)}
              />
              <Stat
                label="Pace"
                value={formatPaceFor(
                  sport,
                  preview.durationSec / Math.max(1, preview.distanceM),
                  units
                )}
              />
              <Stat
                label="Elevation"
                value={formatElevation(preview.elevationGainM, units)}
                sub={
                  preview.elevationMinM !== undefined
                    ? `min ${formatElevation(preview.elevationMinM, units)}`
                    : undefined
                }
              />
              <Stat label="Splits" value={String(displaySplits.length)} />
              <Stat
                label="Calories"
                value={`${calorieFormatter.format(displayCalories)} kcal`}
              />
            </dl>
          </section>

          <RouteMap route={preview.route} splits={displaySplits} />

          <div className="flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center">
            <Button variant="ghost" onClick={reset}>
              Choose another file
            </Button>
            <Button onClick={handleImport} disabled={importing}>
              {importing ? "Importing…" : "Import activity"}
            </Button>
          </div>
          {importError && (
            <p role="alert" className="text-sm text-destructive">
              {importError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
