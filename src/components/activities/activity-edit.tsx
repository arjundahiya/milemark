"use client";

import Link from "next/link";
import { ArrowLeft, CircleX } from "lucide-react";
import { db } from "@/lib/db";
import { formatDay, SPORT_LABEL } from "@/lib/format";
import { useLiveQuery } from "@/hooks/use-live-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { ActivityForm } from "./activity-form";

function EditSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-60" />
      </div>
      <Skeleton className="h-[560px] rounded-2xl" />
    </div>
  );
}

export function ActivityEdit({ id }: { id: string }) {
  const { data: activity, loading, error } = useLiveQuery(
    () => db.activities.where("uuid").equals(id).first()
  );
  const { data: settings, loading: settingsLoading } = useLiveQuery(() =>
    db.settings.get("settings")
  );

  if (loading || settingsLoading) return <EditSkeleton />;

  if (error) {
    return (
      <ErrorState
        title="Couldn't load this activity"
        description="Something went wrong reading the local database. Your data is still stored in this browser — try again."
        onRetry={() => window.location.reload()}
      />
    );
  }

  if (!activity) {
    return (
      <EmptyState
        icon={CircleX}
        title="Activity not found"
        description="This activity isn't in your local history. It may have been deleted, or the link is out of date."
        action={
          <Button asChild className="rounded-full">
            <Link href="/activities">Back to all activities</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/activities/${activity.uuid}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Back to activity
        </Link>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
          Edit activity
        </h1>
        <p className="numeral mt-1 text-sm text-muted-foreground">
          {activity.name ?? SPORT_LABEL[activity.sport]} ·{" "}
          {formatDay(activity.startedAt)}
        </p>
      </div>
      <ActivityForm
        key={activity.uuid}
        activity={activity}
        units={settings?.units}
      />
    </div>
  );
}