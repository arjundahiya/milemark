# Milemark

Private, offline-first fitness tracking for runs, rides, walks, swims and indoor rows. No accounts, no social feed, no backend — everything lives in your browser and never leaves your device.

## Features

- **Activity log** — searchable, filterable list of sessions with distance, pace and duration
- **Dashboard** — recent activity, this week's distance and a weekly goal with live progress
- **Activity detail** — route map, elevation and heart-rate charts, kilometre splits, per-activity GPX export
- **Manual entry** — log a session in seconds when you don't have a GPS device
- **GPX, TCX, FIT & JSON import** — drop in files from Strava, Garmin and friends (including indoor sessions without GPS), or restore your own JSON backup; everything is previewed and validated before it's saved, and activities already in your history are skipped
- **Records** — personal bests (longest distance, fastest pace, biggest climbs) and activity streaks
- **Metric / imperial** — one switch reformats every distance, pace and elevation
- **Dark, light and system themes**
- **Offline-first PWA** — installable; a service worker caches the app shell so the app keeps working without a network (your data is local anyway)
- **Your data, portable** — full JSON export and restore, per-activity GPX export, demo data seeding and reset, delete-all

## Privacy & data

- Single-user by design: no sign-up, no server, no analytics, no cookies beyond theme preference.
- All activities, goals and settings are stored in your browser's IndexedDB (database `milemark`).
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

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Deployment

Standard Next.js deployment: `npm run build`, then `npm start` — or any platform that runs Next.js, such as Vercel.

Social preview (`og:image`) URLs are built from `metadataBase`, which defaults to `https://milemark-omega.vercel.app`. When deploying elsewhere or adding a custom domain, set the `NEXT_PUBLIC_SITE_URL` environment variable at build time.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + React + TypeScript
- Tailwind CSS with shadcn/ui-style primitives built on Radix
- [Dexie](https://dexie.org) (IndexedDB wrapper) with `liveQuery` for reactive UI
- [next-themes](https://github.com/pacocoursey/next-themes) for theme handling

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

- FIT file import
- Goal history and long-term trends
- More export formats (CSV, KML)
