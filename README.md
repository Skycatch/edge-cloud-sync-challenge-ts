# Edge-to-Cloud Sync Monitor (TypeScript + React + Zustand)

## Context

This is a lightweight React + Zustand monitoring dashboard for an Edge-to-Cloud sync service.

All mock records and simulated behavior live inside the Zustand store (`src/store/useSyncStore.ts`), while `src/App.tsx` currently contains unwired UI placeholders.

## Project Structure

- `src/store/useSyncStore.ts` — Zustand store holding mock records, sync status, metrics, config, and simulated  actions.
- `src/App.tsx` — React monitoring dashboard (currently using hardcoded placeholder values).
- `src/styles.css` — Base styling for the dashboard.

## Getting Started

Start the dev server (StackBlitz runs this automatically in the preview pane) or run typecheck:

```bash
npm run dev
npm run typecheck
```

## Guidelines

- You may consult official documentation (e.g., MDN, React, Zustand, TypeScript docs), but **please do not use AI coding assistants**.
- Think out loud! We care as much about *why* you structure state, selectors, and effects a certain way as the final working UI.
