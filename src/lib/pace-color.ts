import type { Split, TrackPoint } from "./db";

export interface PaceSegment {
  positions: [number, number][];
  color: string;
}

export const PACE_COLORS = [
  "oklch(0.86 0.23 145)",
  "oklch(0.86 0.2 105)",
  "oklch(0.86 0.17 75)",
  "oklch(0.84 0.17 45)",
  "oklch(0.81 0.19 22)",
];

export function canPaceColor(route: TrackPoint[], splits: Split[]): boolean {
  if (splits.length < 2 || route.length < 2) return false;
  return route.every((point) => point.distance !== undefined);
}

function paceColor(pace: number, fastest: number, slowest: number): string {
  if (slowest <= fastest) return PACE_COLORS[2];
  const t = (pace - fastest) / (slowest - fastest);
  const index = Math.min(
    PACE_COLORS.length - 1,
    Math.floor(t * PACE_COLORS.length)
  );
  return PACE_COLORS[index];
}

export function buildPaceSegments(
  route: TrackPoint[],
  splits: Split[]
): PaceSegment[] | null {
  if (!canPaceColor(route, splits)) return null;
  const bounds: number[] = [0];
  for (const split of splits) {
    bounds.push(bounds[bounds.length - 1] + split.distanceM);
  }
  const groups: [number, number][][] = splits.map(() => []);
  for (const point of route) {
    const distance = point.distance ?? 0;
    let index = bounds.length - 2;
    for (let i = bounds.length - 2; i >= 0; i--) {
      if (distance >= bounds[i]) {
        index = i;
        break;
      }
    }
    groups[index].push([point.lat, point.lon]);
  }
  const paces = splits.map((split) =>
    split.durationSec / Math.max(1, split.distanceM)
  );
  const fastest = Math.min(...paces);
  const slowest = Math.max(...paces);
  const result: PaceSegment[] = [];
  let previousEnd: [number, number] | null = null;
  for (let i = 0; i < groups.length; i++) {
    let positions = groups[i];
    if (!positions.length) continue;
    if (previousEnd) positions = [previousEnd, ...positions];
    if (positions.length >= 2) {
      result.push({
        positions,
        color: paceColor(paces[i], fastest, slowest),
      });
    }
    previousEnd = positions[positions.length - 1];
  }
  return result.length ? result : null;
}