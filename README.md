# Milemark

Private, offline-first fitness tracking for runs, rides, walks, swims and indoor rows. No accounts, no social feed, no backend — everything lives in your browser and never leaves your device.

## Features

- **Activity log** — searchable, filterable list of sessions with distance, pace and duration
- **Dashboard** — recent activity, this week's distance, a weekly goal with live progress, a training-year heatmap and a shareable year-in-review card
- **Activity detail** — route sketch with an optional interactive map (street or satellite basemap, plus a pace-coloured route overlay), elevation and heart-rate charts, kilometre splits, per-activity GPX export
- **Manual entry** — log a session in seconds when you don't have a GPS device
- **GPX, TCX, FIT & JSON import** — drop in files from Strava, Garmin and friends (including indoor sessions without GPS), or restore your own JSON backup; everything is previewed and validated before it's saved, and activities already in your history are skipped
- **Records** — personal bests (longest distance, fastest pace, biggest climbs), best times at fixed distances (5K through marathon and more, interpolated from the GPS track) and activity streaks
- **Metric / imperial** — one switch reformats every distance, pace and elevation
- **Dark, light and system themes**
- **Offline-first PWA** — installable; a service worker caches the app shell so the app keeps working without a network (your data is local anyway)
- **Your data, portable** — full JSON and CSV export, per-activity GPX export, demo data seeding and reset, delete-all

## Privacy & data

- Single-user by design: no sign-up, no server, no analytics, no cookies beyond theme preference.
- All activities, goals and settings are stored in your browser's IndexedDB (database `milemark`).
- The interactive route map is opt-in: map tiles are requested from CARTO's or Esri's CDN (depending on the selected basemap) only when you enable the map for an activity. The default route sketch — and everything else — stays entirely on your device.
- Clearing site data — or switching browser or device — starts from scratch. Export JSON from **Settings** first if you want to keep your history.
- Demo activities are tagged `source: "demo"` and can be reset or deleted at any time from **Settings**.

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first visit offers to seed twelve weeks of demo data so the app isn't empty — you can reset or delete it from Settings at any time.

Production:

```bash
npm run build
npm start
```

Note: the service worker only registers in production builds, so offline mode is inactive under `npm run dev`.

### Route map API key (optional)

The optional interactive map on the activity detail page offers a street basemap from [CARTO](https://carto.com/basemaps/) and a satellite basemap from [Esri World Imagery](https://goto.arcgisonline.com/maps/World_Imagery) with boundary and place-name labels. Switch between them with the Map / Satellite control on the map. A Pace toggle colours the route by split pace — fastest splits in green, slowest in red — with a legend on the map.

The CARTO street basemap is free for non-commercial use up to 5 million tile requests a month and needs a key:

1. Request a key by email at [carto.com/basemaps/apikey](https://carto.com/basemaps/apikey/) — no account, no card.
2. Add it to `.env.local`:

```bash
NEXT_PUBLIC_CARTO_KEY=your_key_here
```

3. Restart the dev server. In production, set `NEXT_PUBLIC_CARTO_KEY` as a build-time environment variable on your hosting platform and redeploy — `NEXT_PUBLIC_*` variables are inlined at build time.

The Esri satellite basemap needs no key — it works out of the box, even before `NEXT_PUBLIC_CARTO_KEY` is set.

The map is opt-in via a "Show map" toggle on the Route card, and it still renders the route overlay without a valid key — tiles just won't load. The required provider attributions (© OpenStreetMap contributors, © CARTO, Esri) are shown on the map automatically.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Deployment

Standard Next.js deployment: `npm run build`, then `npm start` — or any platform that runs Next.js, such as Vercel.

Social preview (`og:image`) URLs are built from `metadataBase`, which defaults to `https://milemark-omega.vercel.app`. When deploying elsewhere or adding a custom domain, set the `NEXT_PUBLIC_SITE_URL` environment variable at build time. `NEXT_PUBLIC_CARTO_KEY` (route map tiles) is likewise read at build time — set it on your platform and redeploy (see above).

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + React + TypeScript
- Tailwind CSS with shadcn/ui-style primitives built on Radix
- [Dexie](https://dexie.org) (IndexedDB wrapper) with `liveQuery` for reactive UI
- [next-themes](https://github.com/pacocoursey/next-themes) for theme handling
- [Leaflet](https://leafletjs.com) + [react-leaflet](https://react-leaflet.js.org) with CARTO and Esri World Imagery basemaps for the optional interactive route map

## Project structure

```
src/
  app/                  routes: dashboard, /activities, /records, /import, /settings
  components/           UI primitives and feature components
    activities/         log, detail, charts, map, splits, forms
    dashboard/          summaries, weekly goal, recent activity
    shell/              nav, theme toggle, page transitions
    states/             empty / error / loading states
  hooks/                useLiveQuery, useUnits
  lib/                  db (Dexie schema), format (units), stats, goals,
                        file-import, json-import, gpx-export, demo data
public/
  sw.js                 service worker (offline app shell)
  icons/                app icons (SVG + PNG)
  og.png                social preview image
```

## Roadmap

- Goal history and long-term trends
- KML export
