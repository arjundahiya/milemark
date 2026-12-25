import type { TrackPoint } from "@/lib/db";
import {
  elevationValue,
  formatDistance,
  type Units,
} from "@/lib/format";
import { useUnits } from "@/hooks/use-units";
import {
  buildAreaPath,
  buildLinePath,
  downsampleExtremes,
  niceTicks,
  scaleLinear,
  type ChartPoint,
} from "@/lib/svg-chart";

const CHART_WIDTH = 800;
const CHART_HEIGHT = 250;
const MARGIN_TOP = 18;
const MARGIN_RIGHT = 16;
const MARGIN_BOTTOM = 30;
const MARGIN_LEFT = 46;
const MAX_POINTS = 480;

function collectElevationPoints(route: TrackPoint[]): ChartPoint[] {
  const points: ChartPoint[] = [];
  for (const point of route) {
    if (point.altitude !== undefined && point.distance !== undefined) {
      points.push({ x: point.distance, y: point.altitude });
    }
  }
  return points;
}

function ElevationProfile({
  points,
  units,
}: {
  points: ChartPoint[];
  units: Units;
}) {
  const sampled = downsampleExtremes(points, MAX_POINTS, (point) => point);
  let yMin = sampled[0].y;
  let yMax = sampled[0].y;
  for (const point of sampled) {
    if (point.y < yMin) yMin = point.y;
    if (point.y > yMax) yMax = point.y;
  }
  const yPadding = Math.max(2, (yMax - yMin) * 0.15);
  yMin -= yPadding;
  yMax += yPadding;
  const xMin = sampled[0].x;
  const xMax = sampled[sampled.length - 1].x;
  const xScale = scaleLinear(
    [xMin, xMax],
    [MARGIN_LEFT, CHART_WIDTH - MARGIN_RIGHT]
  );
  const yScale = scaleLinear(
    [yMin, yMax],
    [CHART_HEIGHT - MARGIN_BOTTOM, MARGIN_TOP]
  );
  const chartPoints = sampled.map((point) => ({
    x: xScale(point.x),
    y: yScale(point.y),
  }));
  const ticks = niceTicks(yMin, yMax, 4);
  const baselineY = CHART_HEIGHT - MARGIN_BOTTOM;
  const midX = (xMin + xMax) / 2;

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label="Elevation profile"
    >
      <defs>
        <linearGradient id="milemark-elevation-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={MARGIN_LEFT}
            x2={CHART_WIDTH - MARGIN_RIGHT}
            y1={yScale(tick)}
            y2={yScale(tick)}
            stroke="var(--muted-foreground)"
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <text
            x={MARGIN_LEFT - 8}
            y={yScale(tick)}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize="11"
            fill="var(--muted-foreground)"
          >
            {Math.round(elevationValue(tick, units))}
          </text>
        </g>
      ))}
      <path
        d={buildAreaPath(chartPoints, baselineY)}
        fill="url(#milemark-elevation-fill)"
      />
      <path
        d={buildLinePath(chartPoints)}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x={MARGIN_LEFT}
        y={CHART_HEIGHT - 10}
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDistance(xMin, units)}
      </text>
      <text
        x={xScale(midX)}
        y={CHART_HEIGHT - 10}
        textAnchor="middle"
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDistance(midX, units)}
      </text>
      <text
        x={CHART_WIDTH - MARGIN_RIGHT}
        y={CHART_HEIGHT - 10}
        textAnchor="end"
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDistance(xMax, units)}
      </text>
    </svg>
  );
}

export function ElevationChart({ route }: { route: TrackPoint[] }) {
  const units = useUnits();
  const points = collectElevationPoints(route);
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <header className="border-b border-border/60 px-5 py-3.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Elevation
        </h2>
      </header>
      <div className="p-3 sm:p-4">
        {points.length < 2 ? (
          <p className="flex h-44 items-center justify-center text-sm text-muted-foreground">
            No elevation data for this activity.
          </p>
        ) : (
          <ElevationProfile points={points} units={units} />
        )}
      </div>
    </section>
  );
}