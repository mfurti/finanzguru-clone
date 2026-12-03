# Implementation Plan: Period Switcher for Transactions (017)

**Branch**: created with the issue (`gh issue develop`) | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/017-transactions-period/spec.md`

## Summary

A period switcher above the bookings list in Übersicht › Transaktionen (Monat/Quartal/Jahr, ‹ ›, "Aktueller …", dropdown of five years, "Alle"). It is a view on the existing `from`/`to` booking filter in the address: picking a period writes both dates, and the switcher reads them back to show the period's name or "Eigener Zeitraum" (research R1). The budget period bounds move from the API into `packages/shared`, so the web and the budget compute identical ranges for every budget month start (R2). The bar of the budget's switcher is extracted into one presentational component that both switchers use (R3). No API change, no database change.

## Technical Context

**Language/Version**: TypeScript 5 strict; Nuxt 4 + Nuxt UI 4 (web), NestJS 11 (API, only an import change), zod schemas and helpers in `packages/shared`.

**Primary Dependencies**: none new.

**Storage**: none. The period lives only in the page address (`from`, `to`, already present since 003/007).

**Testing**: shared unit tests (period bounds, matching from/to to a period, stepping; budget month start 1 and 25; all months of five years against the former API results), API unit tests stay green after the move (`period.spec.ts`, `budget-month-start.spec.ts`), web component tests (switcher labels, arrows, "Aktueller …" disabled, "Alle", "Eigener Zeitraum", filter reset), Playwright: pick a month, step, reload keeps it, filter panel shows the dates, custom range, export link carries the period, 360 px.

**Target Platform**: browsers on phone, tablet, desktop; local dev server (web 3100 / API 3101).

**Constraints**: the address stays the only source of the period; existing links with `from`/`to` keep working; other views unchanged; no private values in the repository.

## Coding Standards

Same as feature 005 (`specs/005-bank-sync-market-data/plan.md` › Coding Standards). Gates per task commit: lint, format check, typecheck, shared/API/web unit tests, leak guard.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Exact Money | No change to computations; only the date range of an existing filter | Pass |
| II. Owner-Controlled, Local Data | No new data, no outbound request | Pass |
| III. Public Repo Hygiene | No private values; leak guard per commit | Pass |
| IV. Tested by Layer | Shared unit, API unit (unchanged behaviour), component, Playwright | Pass |
| V. Local First, Deploy by Separate Plan | Local dev server only; release later via the 015 runbook | Pass |
| VI. German, Responsive, Honest UI | German labels, 360 px, light/dark, "Eigener Zeitraum" instead of a wrong name | Pass |

Post-design re-check: Pass.

## Project Structure

```text
specs/017-transactions-period/ plan.md research.md data-model.md contracts/ui.md quickstart.md tasks.md

packages/shared/src/period.ts                        # periodBounds, shiftPeriod, matchPeriod, periodChoices (moved + new)
packages/shared/src/index.ts                         # export
packages/shared/test/period.spec.ts                  # bounds, match, shift; start day 1 and 25
apps/api/src/domain/period.ts                        # re-export the moved helpers, keep the rest
apps/web/app/components/common/PeriodBar.vue          # presentational bar (arrows, picker, range, current, granularity, "Alle" slot)
apps/web/app/components/budget/PeriodSwitcher.vue     # uses PeriodBar, behaviour unchanged
apps/web/app/composables/useBookingPeriod.ts          # derive selection from state.from/to, write via set()
apps/web/app/components/transactions/BookingPeriodSwitcher.vue
apps/web/app/pages/transactions.vue                   # switcher above BookingsTable
apps/web/i18n/locales/de.json                         # periodPicker.all, periodPicker.custom, …
apps/web/tests/…                                      # component tests
e2e/us017-transactions-period.spec.ts
```

## Complexity Tracking

No violations.
