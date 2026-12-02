# Personal Metrics Dashboard (prototype)

A single-page app for tracking personal metrics you enter by hand (sleep, steps, mood, weight, ...)
and seeing trends over time. Everything is stored in your browser's `localStorage`; there is no backend.

## Features

- **Metrics**: name, unit, optional daily target and value bounds. Ships with 3 example metrics
  (Sleep, Steps, Mood) and ~30 days of seeded demo data. **Clear demo data** removes the seeded
  entries but keeps the example metrics.
- **Log an entry**: metric, date (defaults to today) and value, with inline validation
  (numeric, within the metric's bounds, valid date, not in the future). Logging a second value for the
  same metric and day replaces the first one.
- **Dashboard**: one card per metric with the latest value, 7-day average, change vs the previous
  7 days and a 30-day line chart (target drawn as a dashed reference line).
- **History**: per-metric entry list with delete.
- **Resilient storage**: all `localStorage` access is wrapped in try/catch. If storage is missing or
  throws, the app runs in memory and shows a warning; if saved data is corrupt, demo data is loaded
  and a warning is shown.

## Run

Requires Node 22+ and npm 10+.

```bash
npm install
npm run dev        # start the dev server (http://localhost:5173)
npm run test       # run unit and component tests once
npm run coverage   # tests + coverage report (text + coverage/index.html)
npm run build      # type-check and build to dist/
npx tsc --noEmit   # type-check only
```

## Layout

```
src/
  App.tsx                    composition root (wires state to components)
  components/                shared UI (Field, Panel, AppHeader)
  lib/                       dates, number formatting, id generation
  features/
    metrics/                 types, stats, validation, seed data, reducer, useAppData hook, AddMetricForm
    storage/                 localStorage load/save, schema check, StorageBanner
    entries/                 LogEntryForm (+ hook), EntryHistory
    dashboard/               DashboardGrid, MetricCard, MetricChart
```

Pure logic (`stats.ts`, `validation.ts`, `state.ts`, `seed.ts`, `storage.ts`, `schema.ts`) has no
React dependency and is unit tested; the coverage config enforces 80% on `features/metrics/*.ts`
and `features/storage/*.ts`.

## Shortcuts taken

- **Corrupt data is overwritten**: when stored data fails validation, demo data is loaded and saved
  over it. A real app should back up the bad payload or attempt partial recovery.
- **All-or-nothing schema check**: one invalid record marks the whole payload corrupt.
- **No metric edit/delete** and no undo for entry deletion or "Clear demo data".
- **One value per metric per day**: re-logging replaces; no intra-day entries or aggregation.
- **Bundle size**: Recharts makes the single JS chunk ~640 kB (~190 kB gzipped); the chunk warning
  limit was raised instead of code-splitting.
- **"Today" is local browser time**, computed per render; no timezone handling beyond that.
- **No storage versioning/migrations** beyond the `metrics-dashboard:v1` key.
- **Charts are not unit tested** beyond rendering (jsdom has no layout; `ResizeObserver` is stubbed).
- **No E2E tests, linting or formatting config** yet; component tests cover the main flows.
- **Change vs previous 7 days is shown neutrally** (arrow + value), since "up" is not always better.
