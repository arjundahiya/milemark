import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityEdit } from "@/components/activities/activity-edit";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Edit activity" };

export default function ActivityEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <ActivityEditRoute params={params} />
    </Suspense>
  );
}

async function ActivityEditRoute({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params;
  return <ActivityEdit key={id} id={id} />;
}