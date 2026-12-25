"use client";

import { useState, type FormEvent } from "react";
import { Crown, Pencil } from "lucide-react";
import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useUnits } from "@/hooks/use-units";
import {
  GOAL_PRESETS,
  goalProgress,
  goalTargetInputValue,
  parseGoalInput,
  saveGoal,
  weekBounds,
  weekStartKey,
} from "@/lib/goals";
import { formatDay, formatDistance, type Units } from "@/lib/format";
import { summarizeActivities } from "@/lib/stats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

export function WeeklyGoal() {
  const units = useUnits();
  const weekKey = weekStartKey();
  const [editing, setEditing] = useState(false);

  const { data, loading } = useLiveQuery(async () => {
    const { startMs, endMs } = weekBounds(weekKey);
    const [activities, goal] = await Promise.all([
      db.activities
        .where("startedAt")
        .between(startMs, endMs, true, false)
        .toArray(),
      db.goals.where("weekStart").equals(weekKey).first(),
    ]);
    return { activities, goal };
  });

  if (loading) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Weekly goal
        </h2>
        <div className="space-y-3.5 rounded-2xl border border-border/60 bg-card px-5 py-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-2.5 w-full rounded-full" />
          <Skeleton className="h-3 w-28" />
        </div>
      </section>
    );
  }

  const goal = data?.goal;
  const activities = data?.activities ?? [];
  const weekDistanceM = summarizeActivities(activities).distanceM;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Weekly goal
        </h2>
        {goal && !editing && (
          <Button
            variant="ghost"
            size="sm"
            className="-mr-2 text-muted-foreground"
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden="true" />
            Edit
          </Button>
        )}
      </div>
      <div className="rounded-2xl border border-border/60 bg-card px-5 py-4">
        {goal && !editing ? (
          <GoalProgressCard
            weekKey={weekKey}
            units={units}
            weekDistanceM={weekDistanceM}
            targetDistanceM={goal.targetDistanceM}
            activityCount={activities.length}
          />
        ) : (
          <GoalForm
            weekKey={weekKey}
            units={units}
            initialTargetM={goal?.targetDistanceM}
            hasGoal={Boolean(goal)}
            onDone={() => setEditing(false)}
          />
        )}
      </div>
    </section>
  );
}

function GoalForm({
  weekKey,
  units,
  initialTargetM,
  hasGoal,
  onDone,
}: {
  weekKey: string;
  units: Units;
  initialTargetM?: number;
  hasGoal: boolean;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(() =>
    initialTargetM !== undefined
      ? goalTargetInputValue(initialTargetM, units)
      : ""
  );
  const [error, setError] = useState<string | null>(null);
  const suffix = units === "imperial" ? "mi" : "km";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseGoalInput(draft, units);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    try {
      await saveGoal(weekKey, parsed.meters);
      onDone();
    } catch {
      setError("Couldn't save the goal. Please try again.");
    }
  }

  return (
    <form className="space-y-3.5" onSubmit={submit}>
      <div className="space-y-1.5">
        <Label htmlFor="wg-target">Weekly target</Label>
        <div className="relative">
          <Input
            id="wg-target"
            inputMode="decimal"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error) setError(null);
            }}
            placeholder={units === "imperial" ? "15" : "25"}
            className="pr-9"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "wg-target-error" : undefined}
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            {suffix}
          </span>
        </div>
        {error && (
          <p
            id="wg-target-error"
            role="alert"
            className="text-xs text-destructive"
          >
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {GOAL_PRESETS[units].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setDraft(String(preset));
              setError(null);
            }}
            className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {preset} {suffix}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" className="rounded-full">
          {hasGoal ? "Update goal" : "Set goal"}
        </Button>
        {hasGoal && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function GoalProgressCard({
  weekKey,
  units,
  weekDistanceM,
  targetDistanceM,
  activityCount,
}: {
  weekKey: string;
  units: Units;
  weekDistanceM: number;
  targetDistanceM: number;
  activityCount: number;
}) {
  const { startMs, endMs } = weekBounds(weekKey);
  const progress = goalProgress(weekDistanceM, targetDistanceM);

  return (
    <div className="space-y-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight">
          {formatDistance(weekDistanceM, units)}
          <span className="text-base font-normal text-muted-foreground">
            {" / "}
            {formatDistance(targetDistanceM, units)}
          </span>
        </p>
        <p className="shrink-0 text-xs text-muted-foreground">
          {formatDay(startMs)} – {formatDay(endMs - 86400000)}
        </p>
      </div>
      <Progress
        value={progress.pct}
        className="h-2.5"
        aria-label="Weekly goal progress"
      />
      {progress.reached ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
          <Crown className="size-4" aria-hidden="true" />
          Goal reached — nice work.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {activityCount === 0
            ? "No sessions this week yet — log or import one to get going."
            : `${formatDistance(progress.remainingM, units)} to go.`}
        </p>
      )}
    </div>
  );
}