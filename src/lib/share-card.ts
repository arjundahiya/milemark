import type { Activity, HrSample, TrackPoint } from "./db";
import type { YearSummary } from "./year-review";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatPaceFor,
  formatTime,
  SPORT_LABEL,
  type Units,
} from "./format";
import { downsampleExtremes, scaleLinear } from "./svg-chart";

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

const BRAND = "oklch(0.84 0.21 126)";
const BG = "oklch(0.145 0.006 260)";
const PANEL = "oklch(0.208 0.007 260)";
const PANEL_BORDER = "oklch(0.3 0.008 260)";
const TEXT = "oklch(0.955 0.004 100)";
const MUTED = "oklch(0.665 0.01 260)";
const FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function font(weight: number, size: number): string {
  return `${weight} ${size}px ${FONT_STACK}`;
}

export function shareFileName(activity: Activity): string {
  const stem = (activity.name ?? SPORT_LABEL[activity.sport])
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${stem || "activity"}.png`;
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (
    truncated.length > 1 &&
    ctx.measureText(`${truncated}…`).width > maxWidth
  ) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point {
  x: number;
  y: number;
}

function projectRoute(
  route: TrackPoint[],
  box: Box
): Point[] {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const point of route) {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLon = Math.min(minLon, point.lon);
    maxLon = Math.max(maxLon, point.lon);
  }
  const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const cosLat = Math.max(0.01, Math.cos(midLat));
  const spanLat = maxLat - minLat;
  const spanLon = (maxLon - minLon) * cosLat;
  if (spanLat < 1e-7 && spanLon < 1e-7) {
    return route.map(() => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 }));
  }
  const scale = Math.min(
    box.w / Math.max(spanLon, 1e-9),
    box.h / Math.max(spanLat, 1e-9)
  );
  const offsetX = box.x + (box.w - spanLon * scale) / 2;
  const offsetY = box.y + (box.h - spanLat * scale) / 2;
  return route.map((point) => ({
    x: offsetX + (point.lon - minLon) * cosLat * scale,
    y: offsetY + (maxLat - point.lat) * scale,
  }));
}

function strokePoints(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
}

function drawRoute(
  ctx: CanvasRenderingContext2D,
  route: TrackPoint[],
  box: Box
): void {
  const points = projectRoute(route, box);
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  strokePoints(ctx, points);
  const start = points[0];
  const end = points[points.length - 1];
  ctx.fillStyle = BRAND;
  ctx.beginPath();
  ctx.arc(start.x, start.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEXT;
  ctx.beginPath();
  ctx.arc(end.x, end.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawHrCurve(
  ctx: CanvasRenderingContext2D,
  hrSeries: HrSample[],
  box: Box
): void {
  let tMin = Infinity;
  let tMax = -Infinity;
  let hrMin = Infinity;
  let hrMax = -Infinity;
  for (const sample of hrSeries) {
    tMin = Math.min(tMin, sample.t);
    tMax = Math.max(tMax, sample.t);
    hrMin = Math.min(hrMin, sample.hearRate);
    hrMax = Math.max(hrMax, sample.hearRate);
  }
  const pad = Math.max(4, (hrMax - hrMin) * 0.12);
  const xScale = scaleLinear([tMin, tMax], [box.x, box.x + box.w]);
  const yScale = scaleLinear([hrMin - pad, hrMax + pad], [box.y + box.h, box.y]);
  const points = hrSeries.map((sample) => ({
    x: xScale(sample.t),
    y: yScale(sample.hearRate),
  }));
  const sampled = downsampleExtremes(points, 480, (point) => point);
  const baseline = box.y + box.h;
  ctx.beginPath();
  ctx.moveTo(sampled[0].x, baseline);
  for (const point of sampled) ctx.lineTo(point.x, point.y);
  ctx.lineTo(sampled[sampled.length - 1].x, baseline);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, box.y, 0, baseline);
  gradient.addColorStop(0, "oklch(0.84 0.21 126 / 0.35)");
  gradient.addColorStop(1, "oklch(0.84 0.21 126 / 0)");
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  strokePoints(ctx, sampled);
}

function drawStat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  value: string
): void {
  ctx.fillStyle = MUTED;
  ctx.font = font(600, 20);
  ctx.fillText(label.toUpperCase(), x, y);
  ctx.fillStyle = TEXT;
  ctx.font = font(700, 44);
  ctx.fillText(value, x, y + 34);
}

export async function renderShareCard(
  activity: Activity,
  units: Units
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");
  ctx.textBaseline = "top";

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const title = activity.name ?? SPORT_LABEL[activity.sport];
  const hasRoute = activity.route.length >= 2;
  const hasHr = !hasRoute && (activity.hrSeries?.length ?? 0) >= 2;
  const hasVisual = hasRoute || hasHr;

  ctx.fillStyle = BRAND;
  ctx.font = font(600, 22);
  ctx.fillText(
    `MILEMARK · ${SPORT_LABEL[activity.sport].toUpperCase()}`,
    72,
    88
  );

  ctx.fillStyle = TEXT;
  ctx.font = font(700, 64);
  ctx.fillText(
    truncateToWidth(ctx, title, hasVisual ? 520 : 1056),
    72,
    136
  );

  ctx.fillStyle = MUTED;
  ctx.font = font(400, 26);
  ctx.fillText(
    `${formatDay(activity.startedAt)} · ${formatTime(activity.startedAt)} · ${SPORT_LABEL[activity.sport]}`,
    72,
    234
  );

  const stats: { label: string; value: string }[] = [
    {
      label: "Distance",
      value: formatDistance(activity.distanceM, units),
    },
    {
      label: "Pace",
      value: formatPaceFor(
        activity.sport,
        activity.durationSec / Math.max(1, activity.distanceM),
        units
      ),
    },
    { label: "Duration", value: formatDuration(activity.durationSec) },
  ];
  if (activity.sport !== "row") {
    stats.push({
      label: "Elevation",
      value: formatElevation(activity.elevationGainM, units),
    });
  }
  if (stats.length < 4 && activity.calories !== undefined) {
    stats.push({ label: "Calories", value: `${activity.calories} kcal` });
  }
  if (stats.length < 4 && activity.avgHr !== undefined) {
    stats.push({ label: "Avg HR", value: `${activity.avgHr} bpm` });
  }

  if (hasVisual) {
    const panel: Box = { x: 648, y: 72, w: 480, h: 486 };
    roundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 28);
    ctx.fillStyle = PANEL;
    ctx.fill();
    ctx.strokeStyle = PANEL_BORDER;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = MUTED;
    ctx.font = font(600, 18);
    ctx.fillText(hasRoute ? "ROUTE" : "HEART RATE", panel.x + 28, panel.y + 28);
    const box: Box = {
      x: panel.x + 36,
      y: panel.y + 76,
      w: panel.w - 72,
      h: panel.h - 112,
    };
    if (hasRoute) {
      drawRoute(ctx, activity.route, box);
    } else if (activity.hrSeries) {
      drawHrCurve(ctx, activity.hrSeries, box);
    }
    drawStat(ctx, 72, 316, stats[0].label, stats[0].value);
    drawStat(ctx, 352, 316, stats[1].label, stats[1].value);
    drawStat(ctx, 72, 436, stats[2].label, stats[2].value);
    if (stats[3]) drawStat(ctx, 352, 436, stats[3].label, stats[3].value);
  } else {
    const columns = [72, 344, 616, 888];
    stats.forEach((stat, index) => {
      drawStat(ctx, columns[index], 330, stat.label, stat.value);
    });
  }

  return canvasToBlob(canvas);
}

const MONTH_INITIALS = [
  "J",
  "F",
  "M",
  "A",
  "M",
  "J",
  "J",
  "A",
  "S",
  "O",
  "N",
  "D",
];

export function yearCardFileName(year: number): string {
  return `milemark-${year}.png`;
}

export async function renderYearCard(
  summary: YearSummary,
  units: Units
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");
  ctx.textBaseline = "top";

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  ctx.fillStyle = BRAND;
  ctx.font = font(600, 22);
  ctx.fillText("MILEMARK · YEAR IN REVIEW", 72, 88);

  ctx.fillStyle = TEXT;
  ctx.font = font(700, 88);
  ctx.fillText(String(summary.year), 72, 124);

  ctx.fillStyle = MUTED;
  ctx.font = font(400, 26);
  ctx.fillText(
    `${formatDay(summary.firstAt)} – ${formatDay(summary.lastAt)}`,
    72,
    238
  );

  const stats: { label: string; value: string }[] = [
    { label: "Distance", value: formatDistance(summary.distanceM, units) },
    { label: "Activities", value: String(summary.count) },
    { label: "Moving time", value: formatDuration(summary.durationSec) },
    { label: "Active days", value: String(summary.activeDays) },
    {
      label: "Elevation",
      value: formatElevation(summary.elevationGainM, units),
    },
    { label: "Longest", value: formatDistance(summary.longestM, units) },
  ];
  const statPositions: [number, number][] = [
    [72, 300],
    [352, 300],
    [72, 396],
    [352, 396],
    [72, 492],
    [352, 492],
  ];
  stats.forEach((stat, index) => {
    const [x, y] = statPositions[index];
    drawStat(ctx, x, y, stat.label, stat.value);
  });

  const panel: Box = { x: 648, y: 72, w: 480, h: 486 };
  roundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 28);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_BORDER;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = MUTED;
  ctx.font = font(600, 18);
  ctx.fillText("MONTHLY DISTANCE", panel.x + 28, panel.y + 28);

  const box: Box = {
    x: panel.x + 36,
    y: panel.y + 96,
    w: panel.w - 72,
    h: panel.h - 176,
  };
  const maxM = Math.max(...summary.monthlyM, 1);
  const yScale = scaleLinear([0, maxM], [box.y + box.h, box.y]);
  const slot = box.w / 12;
  const barW = slot * 0.56;
  summary.monthlyM.forEach((meters, month) => {
    const x = box.x + slot * month + (slot - barW) / 2;
    const baseline = box.y + box.h;
    ctx.fillStyle = MUTED;
    ctx.font = font(600, 14);
    ctx.textAlign = "center";
    ctx.fillText(MONTH_INITIALS[month], x + barW / 2, baseline + 14);
    ctx.textAlign = "left";
    if (meters <= 0) {
      ctx.fillStyle = PANEL_BORDER;
      ctx.fillRect(x, baseline - 2, barW, 2);
      return;
    }
    const y = yScale(meters);
    const height = Math.max(4, baseline - y);
    const gradient = ctx.createLinearGradient(0, y, 0, baseline);
    gradient.addColorStop(0, BRAND);
    gradient.addColorStop(1, "oklch(0.84 0.21 126 / 0.3)");
    ctx.fillStyle = gradient;
    roundedRectPath(
      ctx,
      x,
      baseline - height,
      barW,
      height,
      Math.min(4, height / 2)
    );
    ctx.fill();
  });

  return canvasToBlob(canvas);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode the share image"));
    }, "image/png");
  });
}