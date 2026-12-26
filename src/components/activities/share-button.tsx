"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import type { Activity } from "@/lib/db";
import {
  formatDay,
  formatDistance,
  SPORT_LABEL,
  type Units,
} from "@/lib/format";
import { downloadBlob } from "@/lib/backup";
import { renderShareCard, shareFileName } from "@/lib/share-card";
import { Button } from "@/components/ui/button";

function isMobileSharePlatform(): boolean {
  if (/Android|iPhone|iPod/i.test(navigator.userAgent)) return true;
  if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) {
    return true;
  }
  return (
    navigator as { userAgentData?: { mobile?: boolean } }
  ).userAgentData?.mobile === true;
}

export function ShareButton({
  activity,
  units,
}: {
  activity: Activity;
  units: Units;
}) {
  const [sharing, setSharing] = useState(false);

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    try {
      const blob = await renderShareCard(activity, units);
      const fileName = shareFileName(activity);
      const file = new File([blob], fileName, { type: "image/png" });
      if (isMobileSharePlatform() && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: activity.name ?? SPORT_LABEL[activity.sport],
            text: `${formatDay(activity.startedAt)} · ${formatDistance(
              activity.distanceM,
              units
            )} · ${SPORT_LABEL[activity.sport]}`,
          });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
        }
      }
      downloadBlob(blob, fileName);
    } catch (error) {
      console.error("Share card failed", error);
    } finally {
      setSharing(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="rounded-full"
      onClick={handleShare}
      disabled={sharing}
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
      {sharing ? "Preparing…" : "Share"}
    </Button>
  );
}