# Edge-to-Cloud Sync Monitor (TypeScript + React + Zustand)

## Context

Our edge devices collect telemetry and operational records locally in an `EdgeStore`. Periodically (or when triggered from our monitoring dashboard), a `SyncWorker` runs to upload pending records to our `CloudApi`.

Right now, the app works for tiny happy-path datasets, but it is causing incidents in production:
- Cloud API overload errors (`503`) during spikes
- Duplicate records appearing in the cloud
- Invalid records wasting retries or silently disappearing
- High memory usage and strange behavior when sync cycles overlap
- Dashboard state bugs, unnecessary re-renders, and timer leaks when Auto-Sync is toggled

## Project Structure

- `src/sync/types.ts` — Shared TypeScript interfaces.
- `src/sync/edgeStore.ts` — Simulated local edge database (supports reading pending records and updating their sync state).
- `src/sync/cloudApi.ts` — Simulated remote cloud API (supports idempotency keys, concurrency limits, transient/permanent errors, and rate/payload limits).
- `src/sync/syncWorker.ts` — **Core sync service to review and improve.**
- `src/store/useSyncStore.ts` — **Zustand state store** connecting `SyncWorker` to the React UI.
- `src/App.tsx` — **React monitoring dashboard** displaying live sync state and metrics.
- `test/syncWorker.test.ts` — Automated `SyncWorker` test suite (built-in `node:test` run via `tsx`).

## Getting Started

Run the `SyncWorker` tests:

```bash
npm test
```

Start the React dashboard (StackBlitz runs this automatically in the preview pane) or typecheck:

```bash
npm run dev
npm run typecheck
```

## Guidelines

- **Do not modify** `src/sync/cloudApi.ts` or `src/sync/edgeStore.ts` unless discussed with your interviewers — treat them as existing infrastructure.
- You may consult official documentation (e.g., MDN, Node.js, React, Zustand, TypeScript docs), but **please do not use AI coding assistants**.
- Think out loud! We care as much about *why* you make a decision and the tradeoffs you consider as the final code.
