import type { Metadata } from "next";
import { ImportPanel } from "@/components/import/import-panel";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Bring your history"
        title="Import"
        description="Drop a GPX or TCX file to add it to your history."
      />
      <ImportPanel />
    </div>
  );
}
