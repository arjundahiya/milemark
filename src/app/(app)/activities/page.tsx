import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ActivityLog } from "@/components/activities/activity-log";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Activities" };

export default function ActivitiesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="History"
        title="Activities"
        description="Every run, ride, walk and swim you record or import, with filters by sport and date."
        actions={
          <Button asChild className="rounded-full">
            <Link href="/activities/new">
              <Plus aria-hidden="true" />
              New activity
            </Link>
          </Button>
        }
      />
      <ActivityLog />
    </div>
  );
}