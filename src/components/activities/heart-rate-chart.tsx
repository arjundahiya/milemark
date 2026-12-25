import type { TrackPoint } from "@/lib/db";
import { formatDuration } from "@/lib/format";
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

function collectHrPoints(route: TrackPoint[]): ChartPoint[] {
  const points: ChartPoint[] = [];
  for (const point of route) {
    if (point.hearRate !== undefined) {
      points.push({ x: point.t, y: point.hearRate });
    }
  }
  return points;
}

function HeartRateProfile({
  points,
  avgHr,
}: {
  points: ChartPoint[];
  avgHr?: number;
}) {
  const sampled = downsampleExtremes(points, MAX_POINTS, (point) => point);
  let yMin = sampled[0].y;
  let yMax = sampled[0].y;
  for (const point of sampled) {
    if (point.y < yMin) yMin = point.y;
    if (point.y > yMax) yMax = point.y;
  }
  const yPadding = Math.max(4, (yMax - yMin) * 0.15);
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
  const showAvgLine = avgHr !== undefined && avgHr >= yMin && avgHr <= yMax;
  const avgY = showAvgLine && avgHr !== undefined ? yScale(avgHr) : 0;

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label="Heart-rate profile"
    >
      <defs>
        <linearGradient id="milemark-heartrate-fill" x1="0" y1="0" x2="0" y2="1">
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
            {Math.round(tick)}
          </text>
        </g>
      ))}
      <path
        d={buildAreaPath(chartPoints, baselineY)}
        fill="url(#milemark-heartrate-fill)"
      />
      <path
        d={buildLinePath(chartPoints)}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {showAvgLine && avgHr !== undefined && (
        <>
          <line
            x1={MARGIN_LEFT}
            x2={CHART_WIDTH - MARGIN_RIGHT}
            y1={avgY}
            y2={avgY}
            stroke="var(--muted-foreground)"
            strokeOpacity="0.5"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={CHART_WIDTH - MARGIN_RIGHT}
            y={avgY - 5}
            textAnchor="end"
            fontSize="11"
            fill="var(--muted-foreground)"
          >
            avg {avgHr} bpm
          </text>
        </>
      )}
      <text
        x={MARGIN_LEFT}
        y={CHART_HEIGHT - 10}
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDuration(xMin)}
      </text>
      <text
        x={xScale(midX)}
        y={CHART_HEIGHT - 10}
        textAnchor="middle"
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDuration(midX)}
      </text>
      <text
        x={CHART_WIDTH - MARGIN_RIGHT}
        y={CHART_HEIGHT - 10}
        textAnchor="end"
        fontSize="11"
        fill="var(--muted-foreground)"
      >
        {formatDuration(xMax)}
      </text>
    </svg>
  );
}

export function HeartRateChart({
  route,
  avgHr,
}: {
  route: TrackPoint[];
  avgHr?: number;
}) {
  const points = collectHrPoints(route);
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <header className="border-b border-border/60 px-5 py-3.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Heart rate
        </h2>
      </header>
      <div className="p-3 sm:p-4">
        {points.length < 2 ? (
          <p className="flex h-44 items-center justify-center text-sm text-muted-foreground">
            No heart-rate data for this activity.
          </p>
        ) : (
          <HeartRateProfile points={points} avgHr={avgHr} />
        )}
      </div>
    </section>
  );
}