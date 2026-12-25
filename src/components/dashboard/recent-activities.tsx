"use client";

import { Zap } from "lucide-react";
import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/states/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityRow } from "@/components/activities/activity-row";

export function RecentActivities() {
  const { data: recent, loading } = useLiveQuery(() =>
    db.activities.orderBy("startedAt").reverse().limit(6).toArray()
  );

  if (loading) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Recent
        </h2>
        <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!recent?.length) {
    return (
      <EmptyState
        icon={Zap}
        title="No activities yet"
        description="Add a session manually or import a GPX, TCX or FIT file to get started."
      />
    );
  }

  const hasDemo = recent.some((activity) => activity.source === "demo");

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Recent
        </h2>
        {hasDemo && (
          <Badge variant="secondary" className="rounded-full">
            Demo data
          </Badge>
        )}
      </div>
      <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card">
        {recent.map((activity) => (
          <ActivityRow key={activity.uuid} activity={activity} />
        ))}
      </ul>
    </section>
  );
}