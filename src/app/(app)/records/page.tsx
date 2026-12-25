import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { RecordsBoard } from "@/components/records/records-board";

export const metadata: Metadata = { title: "Records" };

export default function RecordsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Milestones"
        title="Records"
        description="Personal records — best distances, fastest paces, biggest climbs and streaks."
      />
      <RecordsBoard />
    </div>
  );
}
