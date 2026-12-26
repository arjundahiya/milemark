"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  useMap,
} from "react-leaflet";
import type { PathOptions } from "leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";
import type { Split, TrackPoint } from "@/lib/db";
import {
  buildPaceSegments,
  canPaceColor,
  PACE_COLORS,
} from "@/lib/pace-color";

const emptySubscribe = () => () => {};

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://carto.com/attribution/">CARTO</a>';

const ESRI_IMAGERY_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_LABELS_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const ESRI_IMAGERY_ATTRIBUTION =
  "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community";
const ESRI_LABELS_ATTRIBUTION =
  "Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS user community";

const MIN_SPAN = 0.01;
const ENVELOPE = 0.005;

function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export default function RouteLeafletMap({
  route,
  splits,
}: {
  route: TrackPoint[];
  splits: Split[];
}) {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const isDark = !mounted || resolvedTheme !== "light";
  const [basemap, setBasemap] = useState<"street" | "satellite">("street");
  const [paceMode, setPaceMode] = useState(false);

  const paceAvailable = useMemo(
    () => canPaceColor(route, splits),
    [route, splits]
  );
  const paceSegments = useMemo(
    () => (paceMode ? buildPaceSegments(route, splits) : null),
    [paceMode, route, splits]
  );

  const positions = useMemo(
    () => route.map((point) => [point.lat, point.lon] as [number, number]),
    [route]
  );

  const bounds = useMemo(() => {
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLon = Infinity;
    let maxLon = -Infinity;
    for (const point of route) {
      if (point.lat < minLat) minLat = point.lat;
      if (point.lat > maxLat) maxLat = point.lat;
      if (point.lon < minLon) minLon = point.lon;
      if (point.lon > maxLon) maxLon = point.lon;
    }
    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    if (maxLat - minLat < MIN_SPAN) {
      minLat = centerLat - ENVELOPE;
      maxLat = centerLat + ENVELOPE;
    }
    if (maxLon - minLon < MIN_SPAN) {
      minLon = centerLon - ENVELOPE;
      maxLon = centerLon + ENVELOPE;
    }
    return [
      [minLat, minLon],
      [maxLat, maxLon],
    ] as [[number, number], [number, number]];
  }, [route]);

  const lineColor = isDark ? "oklch(0.905 0.257 126)" : "oklch(0.84 0.21 126)";
  const casingColor =
    basemap === "satellite" || !isDark
      ? "oklch(1 0 0)"
      : "oklch(0.208 0.007 260)";
  const palette = { casing: casingColor, line: lineColor };

  const casingOptions: PathOptions = {
    color: palette.casing,
    weight: 8,
    opacity: 0.9,
    lineCap: "round",
    lineJoin: "round",
  };
  const lineOptions: PathOptions = {
    color: palette.line,
    weight: 3.5,
    opacity: 1,
    lineCap: "round",
    lineJoin: "round",
  };
  const markerOptions: PathOptions = {
    color: palette.casing,
    fillColor: palette.line,
    fillOpacity: 1,
    weight: 2.5,
  };

  const host = "https://basemaps.cartocdn.com/rastertiles";
  const key = process.env.NEXT_PUBLIC_CARTO_KEY ?? "";
  const tileUrl = `${host}/${isDark ? "dark_all" : "light_all"}/{z}/{x}/{y}{r}.png?key=${key}`;

  return (
    <div className="relative h-full w-full">
      <MapContainer
        bounds={bounds}
        boundsOptions={{ padding: [24, 24] }}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        {basemap === "street" ? (
          <TileLayer
            key={isDark ? "dark" : "light"}
            url={tileUrl}
            attribution={ATTRIBUTION}
            maxNativeZoom={18}
            maxZoom={20}
          />
        ) : (
          <>
            <TileLayer
              key="esri-imagery"
              url={ESRI_IMAGERY_URL}
              attribution={ESRI_IMAGERY_ATTRIBUTION}
              maxNativeZoom={19}
              maxZoom={20}
            />
            <TileLayer
              key="esri-labels"
              url={ESRI_LABELS_URL}
              attribution={ESRI_LABELS_ATTRIBUTION}
              maxNativeZoom={19}
              maxZoom={20}
              zIndex={2}
            />
          </>
        )}
        {paceMode && paceSegments ? (
          <>
            <Polyline positions={positions} pathOptions={casingOptions} />
            {paceSegments.map((segment, index) => (
              <Polyline
                key={index}
                positions={segment.positions}
                pathOptions={{
                  ...lineOptions,
                  weight: 4.5,
                  color: segment.color,
                }}
              />
            ))}
          </>
        ) : (
          <>
            <Polyline positions={positions} pathOptions={casingOptions} />
            <Polyline positions={positions} pathOptions={lineOptions} />
          </>
        )}
        <CircleMarker
          center={positions[0]}
          radius={5}
          pathOptions={markerOptions}
        />
        <InvalidateOnResize />
      </MapContainer>
      <div className="absolute right-2 top-2 z-[1000] flex flex-col items-end gap-2">
        <div
          role="group"
          aria-label="Basemap"
          className="flex overflow-hidden rounded-lg border border-border bg-card/90 shadow-md backdrop-blur"
        >
          {(
            [
              { value: "street", label: "Map" },
              { value: "satellite", label: "Satellite" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={basemap === option.value}
              onClick={() => setBasemap(option.value)}
              className={cn(
                "px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:bg-foreground/10",
                basemap === option.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        {paceAvailable && (
          <button
            type="button"
            aria-pressed={paceMode}
            onClick={() => setPaceMode((value) => !value)}
            className={cn(
              "rounded-lg border border-border bg-card/90 px-2.5 py-1 text-xs font-medium shadow-md backdrop-blur transition-colors outline-none focus-visible:bg-foreground/10",
              paceMode
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Pace
          </button>
        )}
      </div>
      {paceMode && paceSegments && (
        <div className="absolute bottom-2 left-2 z-[1000] hidden items-center gap-2 rounded-lg border border-border bg-card/90 px-2.5 py-1.5 shadow-md backdrop-blur sm:flex">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Fast
          </span>
          <span
            className="h-2 w-20 rounded-full"
            style={{ background: `linear-gradient(to right, ${PACE_COLORS.join(", ")})` }}
          />
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Slow
          </span>
        </div>
      )}
    </div>
  );
}
