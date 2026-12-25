import type { Activity } from "./db";
import { SPORT_LABEL } from "./format";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function gpxFileName(activity: Activity): string {
  const stem = (activity.name ?? SPORT_LABEL[activity.sport])
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${stem || "activity"}.gpx`;
}

export function buildGpx(activity: Activity): string {
  const name = escapeXml(activity.name ?? SPORT_LABEL[activity.sport]);
  const points = activity.route
    .map((point) => {
      const time = new Date(
        activity.startedAt + point.t * 1000
      ).toISOString();
      const ele =
        point.altitude !== undefined
          ? `<ele>${point.altitude.toFixed(1)}</ele>`
          : "";
      return `      <trkpt lat="${point.lat.toFixed(6)}" lon="${point.lon.toFixed(6)}">${ele}<time>${time}</time></trkpt>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Milemark" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${name}</name>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`;
}