export interface ChartPoint {
  x: number;
  y: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function scaleLinear(
  domain: [number, number],
  range: [number, number]
): (value: number) => number {
  const [domainMin, domainMax] = domain;
  const [rangeMin, rangeMax] = range;
  if (domainMax === domainMin) return () => (rangeMin + rangeMax) / 2;
  return (value) =>
    rangeMin +
    ((value - domainMin) / (domainMax - domainMin)) * (rangeMax - rangeMin);
}

export function buildLinePath(points: ChartPoint[]): string {
  return points
    .map((point, index) =>
      `${index === 0 ? "M" : "L"}${round2(point.x)} ${round2(point.y)}`
    )
    .join(" ");
}

export function buildAreaPath(points: ChartPoint[], baselineY: number): string {
  if (points.length < 2) return "";
  const first = points[0];
  const last = points[points.length - 1];
  return `${buildLinePath(points)} L${round2(last.x)} ${round2(baselineY)} L${round2(
    first.x
  )} ${round2(baselineY)} Z`;
}

export function downsampleExtremes<T>(
  items: T[],
  maxPoints: number,
  getPoint: (item: T) => ChartPoint
): T[] {
  if (items.length <= maxPoints) return items;
  const bucketCount = Math.max(1, Math.floor(maxPoints / 2));
  const bucketSize = Math.ceil(items.length / bucketCount);
  const result: T[] = [];
  for (let start = 0; start < items.length; start += bucketSize) {
    const bucket = items.slice(start, start + bucketSize);
    let minItem = bucket[0];
    let maxItem = bucket[0];
    let minX = getPoint(minItem).x;
    let maxX = getPoint(maxItem).x;
    for (const item of bucket) {
      const { x } = getPoint(item);
      if (x < minX) {
        minX = x;
        minItem = item;
      }
      if (x > maxX) {
        maxX = x;
        maxItem = item;
      }
    }
    if (minItem === maxItem) {
      result.push(minItem);
    } else if (minX <= maxX) {
      result.push(minItem, maxItem);
    } else {
      result.push(maxItem, minItem);
    }
  }
  return result;
}

export function niceTicks(min: number, max: number, targetCount = 3): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [];
  const rawStep = (max - min) / Math.max(1, targetCount);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const step =
    (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) *
    magnitude;
  const ticks: number[] = [];
  for (
    let value = Math.ceil(min / step) * step;
    value <= max + step * 0.001;
    value += step
  ) {
    ticks.push(round2(value));
  }
  return ticks;
}