import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ActivityForm } from "@/components/activities/activity-form";

export const metadata: Metadata = { title: "New activity" };

export default function NewActivityPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Log"
        title="New activity"
        description="Log a session by hand — no GPS needed. It lands in your history straight away."
      />
      <ActivityForm />
    </div>
  );
}
