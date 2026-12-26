import type { HrSample, TrackPoint } from "@/lib/db";
import { formatDuration } from "@/lib/format";
import { HR_ZONES, timeInZones, zoneBoundsBpm } from "@/lib/hr-zones";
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
  maxHr,
}: {
  points: ChartPoint[];
  avgHr?: number;
  maxHr?: number;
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
      {maxHr !== undefined &&
        maxHr > 0 &&
        HR_ZONES.map((zone) => {
          const bounds = zoneBoundsBpm(zone, maxHr);
          const upper = Math.min(bounds.upper ?? yMax, yMax);
          const lower = Math.max(bounds.lower, yMin);
          if (upper <= lower) return null;
          const yTop = yScale(upper);
          const yBottom = yScale(lower);
          const height = yBottom - yTop;
          return (
            <g key={zone.id}>
              <rect
                x={MARGIN_LEFT}
                y={yTop}
                width={CHART_WIDTH - MARGIN_RIGHT - MARGIN_LEFT}
                height={height}
                fill={zone.color}
                opacity="0.1"
              />
              {height >= 14 && (
                <text
                  x={CHART_WIDTH - MARGIN_RIGHT - 6}
                  y={(yTop + yBottom) / 2}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fontSize="10"
                  fill={zone.color}
                  opacity="0.85"
                >
                  {zone.shortLabel}
                </text>
              )}
            </g>
          );
        })}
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

function ZoneStrip({
  points,
  maxHr,
}: {
  points: ChartPoint[];
  maxHr: number;
}) {
  const zones = timeInZones(
    points.map((point) => ({ t: point.x, hearRate: point.y })),
    maxHr
  );
  const active = zones.filter((zoneTime) => zoneTime.seconds > 0);
  if (active.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        {active.map((zoneTime) => (
          <div
            key={zoneTime.zone.id}
            style={{
              width: `${zoneTime.percent}%`,
              backgroundColor: zoneTime.zone.color,
            }}
            title={`${zoneTime.zone.shortLabel} ${zoneTime.zone.label}: ${formatDuration(zoneTime.seconds)}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {active.map((zoneTime) => (
          <span
            key={zoneTime.zone.id}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: zoneTime.zone.color }}
              aria-hidden="true"
            />
            {zoneTime.zone.shortLabel} {formatDuration(zoneTime.seconds)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HeartRateChart({
  route,
  avgHr,
  hrSeries,
  maxHr,
}: {
  route: TrackPoint[];
  avgHr?: number;
  hrSeries?: HrSample[];
  maxHr?: number;
}) {
  const routePoints = collectHrPoints(route);
  const points =
    routePoints.length >= 2 || !hrSeries?.length
      ? routePoints
      : hrSeries.map((sample) => ({ x: sample.t, y: sample.hearRate }));
  const showZones = maxHr !== undefined && maxHr > 0;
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
          <>
            <HeartRateProfile points={points} avgHr={avgHr} maxHr={maxHr} />
            {showZones && <ZoneStrip points={points} maxHr={maxHr} />}
          </>
        )}
      </div>
    </section>
  );
}