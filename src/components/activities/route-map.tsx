"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Map } from "lucide-react";
import type { Split, TrackPoint } from "@/lib/db";
import { buildLinePath } from "@/lib/svg-chart";
import { Button } from "@/components/ui/button";

const RouteLeafletMap = dynamic(() => import("./route-map-leaflet"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full animate-pulse rounded-xl bg-muted sm:h-96" />
  ),
});

const VIEW_WIDTH = 800;
const VIEW_HEIGHT = 460;
const PADDING = 40;
const GRID_COLUMNS = 8;
const GRID_ROWS = 4;

interface RouteGeometry {
  path: string;
  start: { x: number; y: number };
}

function projectRoute(route: TrackPoint[]): RouteGeometry | null {
  if (route.length < 2) return null;
  const meanLat = route.reduce((sum, point) => sum + point.lat, 0) / route.length;
  const cosLat = Math.cos((meanLat * Math.PI) / 180);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const projected = route.map((point) => {
    const x = point.lon * cosLat;
    const y = -point.lat;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    return { x, y };
  });
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  if (spanX < 1e-9 && spanY < 1e-9) return null;
  const innerWidth = VIEW_WIDTH - PADDING * 2;
  const innerHeight = VIEW_HEIGHT - PADDING * 2;
  const scale = Math.min(
    innerWidth / Math.max(spanX, 1e-9),
    innerHeight / Math.max(spanY, 1e-9)
  );
  const offsetX = PADDING + (innerWidth - spanX * scale) / 2;
  const offsetY = PADDING + (innerHeight - spanY * scale) / 2;
  const points = projected.map((point) => ({
    x: offsetX + (point.x - minX) * scale,
    y: offsetY + (point.y - minY) * scale,
  }));
  return { path: buildLinePath(points), start: points[0] };
}

export function RouteMap({
  route,
  splits,
}: {
  route: TrackPoint[];
  splits: Split[];
}) {
  const [mapEnabled, setMapEnabled] = useState(false);
  const geometry = projectRoute(route);
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Route
        </h2>
        {geometry && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 rounded-full px-2.5 text-xs text-muted-foreground"
            onClick={() => setMapEnabled((value) => !value)}
            aria-pressed={mapEnabled}
          >
            <Map className="h-3.5 w-3.5" aria-hidden="true" />
            {mapEnabled ? "Hide map" : "Show map"}
          </Button>
        )}
      </header>
      <div className="p-3 sm:p-4">
        {geometry ? (
          mapEnabled ? (
            <div className="h-72 overflow-hidden rounded-xl sm:h-96">
              <RouteLeafletMap route={route} splits={splits} />
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              className="h-auto w-full"
              role="img"
              aria-label="Route map of the activity"
            >
              <g stroke="var(--muted-foreground)" strokeOpacity="0.12" strokeWidth="1">
                {Array.from({ length: GRID_COLUMNS - 1 }).map((_, index) => {
                  const x = (VIEW_WIDTH / GRID_COLUMNS) * (index + 1);
                  return (
                    <line key={`v${index}`} x1={x} y1="0" x2={x} y2={VIEW_HEIGHT} />
                  );
                })}
                {Array.from({ length: GRID_ROWS - 1 }).map((_, index) => {
                  const y = (VIEW_HEIGHT / GRID_ROWS) * (index + 1);
                  return (
                    <line key={`h${index}`} x1="0" y1={y} x2={VIEW_WIDTH} y2={y} />
                  );
                })}
              </g>
              <path
                d={geometry.path}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.16"
              />
              <path
                d={geometry.path}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx={geometry.start.x}
                cy={geometry.start.y}
                r="5"
                fill="var(--primary)"
                stroke="var(--card)"
                strokeWidth="2.5"
              />
            </svg>
          )
        ) : (
          <p className="flex h-48 items-center justify-center text-sm text-muted-foreground">
            No route data for this activity.
          </p>
        )}
      </div>
    </section>
  );
}
