import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityDetail } from "@/components/activities/activity-detail";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Activity" };

export default function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ActivityDetailRoute params={params} />
    </Suspense>
  );
}

async function ActivityDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params;
  return <ActivityDetail key={id} id={id} />;
}