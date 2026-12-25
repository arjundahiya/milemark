"use client";

import { db } from "@/lib/db";
import { useLiveQuery } from "@/hooks/use-live-query";
import type { Units } from "@/lib/format";

export function useUnits(): Units {
  const { data } = useLiveQuery(() => db.settings.get("settings"));
  return data?.units ?? "metric";
}
