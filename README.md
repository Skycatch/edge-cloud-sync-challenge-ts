# Edge-to-Cloud Sync Worker (TypeScript)

## Context

Our edge devices collect telemetry and operational records locally in an `EdgeStore`. Periodically, a `SyncWorker` runs to upload pending records to our `CloudApi`.

Right now, `SyncWorker` works for tiny happy-path datasets, but it is causing incidents in production:
- Cloud API overload errors (`503`) during spikes
- Duplicate records appearing in the cloud
- Invalid records wasting retries or silently disappearing
- High memory usage and strange behavior when sync cycles overlap

## Project Structure

- `src/types.ts` — Shared TypeScript interfaces.
- `src/edgeStore.ts` — Simulated local edge database (supports reading pending records and updating their sync state).
- `src/cloudApi.ts` — Simulated remote cloud API (supports idempotency keys, concurrency limits, transient/permanent errors, and rate/payload limits).
- `src/syncWorker.ts` — **The service you will review and improve.**
- `test/syncWorker.test.ts` — Automated test suite (built-in `node:test` run via `tsx`).

## Getting Started

Run the test suite:

```bash
npm test
```

Run tests in watch mode or typecheck:

```bash
npm run test:watch
npm run typecheck
```

## Guidelines

- **Do not modify** `src/cloudApi.ts` or `src/edgeStore.ts` unless discussed with your interviewers — treat them as existing infrastructure.
- You may consult official documentation (e.g., MDN, Node.js, TypeScript docs), but **please do not use AI coding assistants**.
- Think out loud! We care as much about *why* you make a decision and the tradeoffs you consider as the final code.
