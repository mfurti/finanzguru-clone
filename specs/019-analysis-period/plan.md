# Implementation Plan: Choose a Period in Analyse (019)

**Branch**: created with the issue (`gh issue develop`) | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/019-analysis-period/spec.md`

## Summary

Analyse gets a period mode next to the rolling ranges: `from`/`to` in the address, shown with the shared period bar of 017 (Monat/Quartal/Jahr, ‹ ›, "Aktueller …", five-year dropdown), kept across Überblick, Geldfluss and Gegenparteien (R1, R2). The analysis API accepts `from`/`to` for overview and counterparties, and the overview returns the period's sums and averages (R3). Geldfluss highlights the selected month with a detail card (R6). Prognose steps to past months – actual result next to the forecast computed "as of day 5" with the same calculation – and to the next month as a projection from the expected month end (R4, R5).

## Technical Context

**Language/Version**: TypeScript 5 strict; Nuxt 4 + Nuxt UI 4 (web), NestJS 11 + Drizzle (SQLite) (API), zod schemas and helpers in `packages/shared`.

**Primary Dependencies**: none new.

**Storage**: none new; no migration.

**Testing**: API unit (period sums, projection without double counting), API e2e (overview/counterparties with `from`/`to`, flow widening, forecast `next`, review month/year, SC-004 "as of day 5" equals a forecast computed on that day for 6 demo months), web component tests (period composable, toolbar modes, Geldfluss card, Prognose modes), Playwright per story incl. 360 px.

**Target Platform**: browsers on phone, tablet, desktop; local dev server (web 3100 / API 3101).

**Performance Goals**: every changed endpoint under 500 ms with the perf seed; the review of a year (12 forecasts) under 1 s.

**Constraints**: ranges remain the default and unchanged; exact cents; German; 360 px; no private values in the repository.

**Scale/Scope**: one owner; five years of bookings.

## Coding Standards

Same as feature 005 (`specs/005-bank-sync-market-data/plan.md` › Coding Standards). Gates per task commit: lint, format check, typecheck, shared/API/web unit tests, leak guard.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Exact Money | Period sums from integer cents; averages half-even | Pass |
| II. Owner-Controlled, Local Data | No new data, no outbound request | Pass |
| III. Public Repo Hygiene | Demo data only in tests; leak guard | Pass |
| IV. Tested by Layer | Unit, API e2e, component, Playwright | Pass |
| V. Local First, Deploy by Separate Plan | No deploy tasks | Pass |
| VI. German, Responsive, Honest UI | "Stand am 5." and the stored-today contracts are stated; empty periods shown as empty | Pass |

Post-design re-check: Pass.

## Project Structure

```text
specs/019-analysis-period/ spec.md plan.md research.md data-model.md contracts/api.md contracts/ui.md quickstart.md tasks.md

packages/shared/src/schemas/account-analysis.ts   # from/to in the query, overview.period, forecast mode, review DTO
apps/api/src/modules/account-analysis/account-analysis.service.ts   # period for overview, counterparties, flow widening
apps/api/src/modules/contracts/forecast.service.ts                  # explicit period, projection, review
apps/api/src/modules/contracts/forecast.controller.ts               # forecast ?from, GET forecast/review
apps/web/app/composables/useAnalysisQuery.ts      # from/to next to range
apps/web/app/composables/useAnalysisPeriod.ts     # period switcher state (R2)
apps/web/app/components/account-analysis/AnalysisToolbar.vue   # ranges + period mode with PeriodBar
apps/web/app/components/account-analysis/AnalysisKpis.vue      # period figures
apps/web/app/components/account-analysis/FlowChart.vue, FlowTable.vue, FlowMonthCard.vue
apps/web/app/components/account-analysis/ForecastReview.vue    # past month / year comparison
apps/web/app/pages/analysis.vue, analysis/{index,flow,forecast,counterparties}.vue
apps/web/i18n/locales/de.json
apps/api/test/…, apps/web/tests/…, e2e/us019-*.spec.ts, e2e/layout-guard (pages with ?from&to)
```

## Complexity Tracking

No violations.
