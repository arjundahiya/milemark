export interface HrZone {
  id: string;
  shortLabel: string;
  label: string;
  minPct: number;
  maxPct: number | null;
  color: string;
}

export const HR_ZONES: HrZone[] = [
  {
    id: "z1",
    shortLabel: "Z1",
    label: "Recovery",
    minPct: 0,
    maxPct: 60,
    color: "hsl(213 94% 66%)",
  },
  {
    id: "z2",
    shortLabel: "Z2",
    label: "Aerobic",
    minPct: 60,
    maxPct: 70,
    color: "hsl(160 84% 44%)",
  },
  {
    id: "z3",
    shortLabel: "Z3",
    label: "Tempo",
    minPct: 70,
    maxPct: 80,
    color: "hsl(45 93% 56%)",
  },
  {
    id: "z4",
    shortLabel: "Z4",
    label: "Threshold",
    minPct: 80,
    maxPct: 90,
    color: "hsl(25 95% 57%)",
  },
  {
    id: "z5",
    shortLabel: "Z5",
    label: "VO2 Max",
    minPct: 90,
    maxPct: null,
    color: "hsl(0 84% 62%)",
  },
];

export function zoneFor(hearRate: number, maxHr: number): HrZone | null {
  if (!Number.isFinite(maxHr) || maxHr <= 0) return null;
  const pct = (hearRate / maxHr) * 100;
  for (const zone of HR_ZONES) {
    if (pct >= zone.minPct && (zone.maxPct === null || pct < zone.maxPct)) {
      return zone;
    }
  }
  return null;
}

export function zoneBoundsBpm(
  zone: HrZone,
  maxHr: number
): { lower: number; upper: number | null } {
  return {
    lower: Math.round((zone.minPct / 100) * maxHr),
    upper: zone.maxPct === null ? null : Math.round((zone.maxPct / 100) * maxHr),
  };
}

export interface ZoneTime {
  zone: HrZone;
  seconds: number;
  percent: number;
}

export function timeInZones(
  points: { t: number; hearRate: number }[],
  maxHr: number
): ZoneTime[] {
  const secondsById = new Map<string, number>();
  for (let i = 0; i < points.length - 1; i++) {
    const dt = points[i + 1].t - points[i].t;
    if (dt <= 0) continue;
    const zone = zoneFor(points[i].hearRate, maxHr);
    if (!zone) continue;
    secondsById.set(zone.id, (secondsById.get(zone.id) ?? 0) + dt);
  }
  let total = 0;
  for (const seconds of secondsById.values()) {
    total += seconds;
  }
  return HR_ZONES.map((zone) => {
    const seconds = secondsById.get(zone.id) ?? 0;
    return {
      zone,
      seconds,
      percent: total > 0 ? (seconds / total) * 100 : 0,
    };
  });
}