import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { BackupNudge } from "@/components/dashboard/backup-nudge";
import { RecentActivities } from "@/components/dashboard/recent-activities";
import { WeeklyGoal } from "@/components/dashboard/weekly-goal";
import { YearHeatmap } from "@/components/dashboard/year-heatmap";
import { YearReviewCard } from "@/components/dashboard/year-review-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Your weekly progress, history and records — all stored privately on this device."
        actions={
          <Button asChild className="rounded-full">
            <Link href="/activities/new">
              <Plus aria-hidden="true" />
              New activity
            </Link>
          </Button>
        }
      />
      <BackupNudge />
      <WeeklyGoal />
      <YearHeatmap />
      <YearReviewCard />
      <RecentActivities />
    </div>
  );
}