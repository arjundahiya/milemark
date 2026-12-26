"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { db, type Activity, type Sport } from "@/lib/db";
import { SPORT_LABEL, type Units } from "@/lib/format";
import { useLiveQuery } from "@/hooks/use-live-query";
import {
  activityToDraft,
  applyDraft,
  draftPreview,
  validateDraft,
  type ActivityDraft,
  type DraftErrors,
  type DraftFieldError,
} from "@/lib/manual-entry";
import { cn } from "@/lib/utils";
import { SportIcon } from "@/components/sport-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const SPORTS: Sport[] = ["run", "ride", "walk", "swim", "row"];

const FIELD_ORDER: DraftFieldError[] = [
  "name",
  "date",
  "time",
  "distance",
  "duration",
  "elevation",
  "notes",
];

const calorieFormatter = new Intl.NumberFormat("en-GB");

function todayParts(): { date: string; time: string } {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return {
    date: `${now.getFullYear()}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

function initialDraft(): ActivityDraft {
  return {
    sport: "run",
    name: "",
    ...todayParts(),
    distance: "",
    duration: "",
    elevation: "",
    notes: "",
  };
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {hint && (
          <span className="text-xs font-normal text-muted-foreground">
            ({hint})
          </span>
        )}
      </Label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function PreviewStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="numeral mt-0.5 text-sm font-semibold tracking-tight">
        {value}
      </dd>
    </div>
  );
}

export function ActivityForm({
  activity,
  units: unitsProp,
}: {
  activity?: Activity;
  units?: Units;
}) {
  const router = useRouter();
  const { data: settings } = useLiveQuery(() => db.settings.get("settings"));
  const units = unitsProp ?? settings?.units ?? "metric";
  const [draft, setDraft] = useState<ActivityDraft>(() =>
    activity ? activityToDraft(activity, units) : initialDraft()
  );
  const [errors, setErrors] = useState<DraftErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const preview = useMemo(() => draftPreview(draft, units), [draft, units]);

  function update(patch: Partial<ActivityDraft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (submitted) setErrors(validateDraft(next, units).errors);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const result = activity
      ? applyDraft(activity, draft, units)
      : validateDraft(draft, units);
    setErrors(result.errors);
    if (!result.activity) {
      const firstInvalid = FIELD_ORDER.find((field) => result.errors[field]);
      if (firstInvalid) {
        document.getElementById(`af-${firstInvalid}`)?.focus();
      }
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      if (activity) {
        await db.activities.put(result.activity);
      } else {
        await db.activities.add(result.activity);
      }
      router.push(`/activities/${result.activity.uuid}`);
    } catch {
      setSaveError(
        "Couldn't save this activity. Browser storage may be unavailable or full."
      );
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        <div className="border-b border-border/60 px-5 py-4">
          <p
            id="af-sport-label"
            className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
          >
            Sport
          </p>
          <div
            role="group"
            aria-labelledby="af-sport-label"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {SPORTS.map((sport) => {
              const active = draft.sport === sport;
              return (
                <button
                  key={sport}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    update(sport === "row" ? { sport, elevation: "" } : { sport })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <SportIcon sport={sport} className="size-3.5" />
                  {SPORT_LABEL[sport]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="af-name" className="sm:col-span-2">
            <Input
              id="af-name"
              value={draft.name}
              onChange={(event) => update({ name: event.target.value })}
              maxLength={80}
              placeholder="Evening run"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "af-name-error" : undefined}
            />
          </Field>

          <Field label="Date" htmlFor="af-date" error={errors.date}>
            <Input
              id="af-date"
              type="date"
              value={draft.date}
              onChange={(event) => update({ date: event.target.value })}
              aria-invalid={errors.date ? true : undefined}
              aria-describedby={errors.date ? "af-date-error" : undefined}
            />
          </Field>

          <Field label="Time" htmlFor="af-time" error={errors.time}>
            <Input
              id="af-time"
              type="time"
              value={draft.time}
              onChange={(event) => update({ time: event.target.value })}
              aria-invalid={errors.time ? true : undefined}
              aria-describedby={errors.time ? "af-time-error" : undefined}
            />
          </Field>

          <Field
            label="Distance"
            htmlFor="af-distance"
            error={errors.distance}
          >
            <div className="relative">
              <Input
                id="af-distance"
                inputMode="decimal"
                value={draft.distance}
                onChange={(event) => update({ distance: event.target.value })}
                placeholder={units === "imperial" ? "6.5" : "10.5"}
                className="pr-9"
                aria-invalid={errors.distance ? true : undefined}
                aria-describedby={
                  errors.distance ? "af-distance-error" : undefined
                }
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                {units === "imperial" ? "mi" : "km"}
              </span>
            </div>
          </Field>

          <Field
            label="Duration"
            htmlFor="af-duration"
            error={errors.duration}
          >
            <Input
              id="af-duration"
              value={draft.duration}
              onChange={(event) => update({ duration: event.target.value })}
              placeholder="1:02:30"
              aria-invalid={errors.duration ? true : undefined}
              aria-describedby={
                errors.duration ? "af-duration-error" : undefined
              }
            />
          </Field>

          {draft.sport !== "row" && (
            <Field
              label="Elevation gain"
              htmlFor="af-elevation"
              hint="optional"
              error={errors.elevation}
            >
              <div className="relative">
                <Input
                  id="af-elevation"
                  inputMode="numeric"
                  value={draft.elevation}
                  onChange={(event) => update({ elevation: event.target.value })}
                  placeholder="0"
                  className="pr-8"
                  aria-invalid={errors.elevation ? true : undefined}
                  aria-describedby={
                    errors.elevation ? "af-elevation-error" : undefined
                  }
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  {units === "imperial" ? "ft" : "m"}
                </span>
              </div>
            </Field>
          )}

          <Field
            label="Notes"
            htmlFor="af-notes"
            hint="optional"
            error={errors.notes}
            className="sm:col-span-2"
          >
            <Textarea
              id="af-notes"
              value={draft.notes}
              onChange={(event) => update({ notes: event.target.value })}
              maxLength={500}
              placeholder="How did it go?"
              aria-invalid={errors.notes ? true : undefined}
              aria-describedby={errors.notes ? "af-notes-error" : undefined}
            />
          </Field>
        </div>

        {preview && (
          <div className="border-t border-border/60 bg-muted/40 px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Preview
            </p>
            <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
              <PreviewStat label="Pace" value={preview.pace} />
              <PreviewStat label="Distance" value={preview.distance} />
              <PreviewStat label="Duration" value={preview.duration} />
              <PreviewStat
                label="Calories"
                value={`${calorieFormatter.format(preview.calories)} kcal`}
              />
              {preview.elevation !== null && (
                <PreviewStat label="Elevation" value={preview.elevation} />
              )}
            </dl>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-4">
          <Button asChild variant="ghost">
            <Link
              href={
                activity ? `/activities/${activity.uuid}` : "/activities"
              }
            >
              Cancel
            </Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : activity ? "Save changes" : "Save activity"}
          </Button>
        </div>
      </div>

      {saveError && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {saveError}
        </p>
      )}
    </form>
  );
}
