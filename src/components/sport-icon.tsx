import { Droplets, Footprints, Kayak, Route, Zap, type LucideIcon } from "lucide-react";
import type { Sport } from "@/lib/db";

export const SPORT_ICONS: Record<Sport, LucideIcon> = {
  run: Zap,
  walk: Footprints,
  ride: Route,
  swim: Droplets,
  row: Kayak,
};

export function SportIcon({ sport, className }: { sport: Sport; className?: string }) {
  const Icon = SPORT_ICONS[sport];
  return <Icon className={className} strokeWidth={1.9} aria-hidden="true" />;
}