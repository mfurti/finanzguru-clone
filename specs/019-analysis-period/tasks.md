# Tasks: Choose a Period in Analyse (019)

**Input**: Design documents from `specs/019-analysis-period/`

**Prerequisites**: plan.md, spec.md, research.md (R1–R7), data-model.md, contracts/api.md, contracts/ui.md, quickstart.md

**Tests**: included (Constitution IV). One commit per task; every task is a working increment with its own tests. Gates per commit: lint, format check, typecheck, shared/API/web unit tests, leak guard. Local dev server (web 3100 / API 3101) only; no deployment tasks (release follows the 015 runbook after the merge). No new dependencies, no migration. Demo or synthetic data only in tests and fixtures.

## Phase 1: Foundational (blocking)

- [X] T001 Shared query and DTOs (R1, R3, contracts/api.md): in `packages/shared/src/schemas/account-analysis.ts` the common analysis query gets optional `from`, `to` (`YYYY-MM-DD`; both or neither, `from ≤ to`, else a validation error → 400); overview DTO gets `period: null | { from, to, incomeCents, consumptionCents, savedCents, saldoCents, savingsRate, months, avgIncomeCents, avgConsumptionCents }`; forecast query gets optional `from`, forecast DTO gets `mode: 'current' | 'next'`; new `analysisReviewQuery` (`scope` `month|year`, `from`, `accounts`) and `analysisReview` DTO `{ scope, from, to, label, actual, asOf | null, asOfDate | null, inRange | null, reason: 'no-data' | null, months: ReviewMonth[] }` with `ReviewMonth = { label, from, to, expectedSurplusCents | null, actualSurplusCents, expectedBalanceCents | null, actualBalanceCents, inRange | null }` (data-model.md); existing responses keep `period: null` / `mode: 'current'` so 018 clients stay valid; schema unit tests in `packages/shared/test/account-analysis-schemas.spec.ts` (one-sided, reversed, invalid dates rejected; range-only accepted).
- [X] T002 Web address state (R1, R2): `apps/web/app/composables/useAnalysisQuery.ts` reads and writes `from`/`to` next to `range` (setting a range removes `from`/`to`, setting a period removes `range`; invalid or one-sided values fall back to range mode; `apiQuery` passes `from`/`to` when set); new `apps/web/app/composables/useAnalysisPeriod.ts` with the `useBookingPeriod` API (`kind`, `granularity`, `bounds`, `isCurrent`, `nextDisabled`, `previous`, `next`, `current`, `pick`, plus `enter(granularity)` and `toRange(range)`) built on `periodBounds`/`shiftPeriod`/`matchPeriod`/`periodChoices` from `packages/shared/src/period.ts` and the budget month start; `apps/web/app/pages/analysis.vue` section navigation keeps `accounts`, `range`, `from`, `to`; component tests `apps/web/tests/analysis-period.spec.ts` (range ↔ period exclusive, start day 25 → December = 25.11.–24.12., custom dates → "Eigener Zeitraum", nav links keep `from`/`to`).

## Phase 2: User Story 1 – Überblick and Gegenparteien for a period (P1) 🎯 MVP

**Goal**: period switcher next to the ranges; Überblick and Gegenparteien cover only the period.

**Independent test**: quickstart Q1–Q6.

- [X] T003 [US1] API overview period (R3): `apps/api/src/modules/account-analysis/account-analysis.service.ts` `overviewData` in period mode uses history `from`–`min(to, today)`, `changeCents` = balance at `min(to, today)` − balance on the day before `from`, `period` block via `sumsBetween` with `months` = budget months of the period (1, 3 or 12; custom: started months) and averages half-even, `reserveMonths` from the last 12 complete months, `expectedMonthEndCents` only when `from ≤ today ≤ to`; controller passes `from`/`to`; unit tests in `apps/api/test/unit/account-analysis.spec.ts` (months count, half-even averages); e2e in `apps/api/test/e2e/account-analysis-overview.e2e-spec.ts` (period sums equal the matching `GET /api/account-analysis/flow` row with 0 cent difference for every one of the last 12 months – SC-002; change within the period; past month has `expectedMonthEndCents: null`; one-sided or reversed → 400; range-only unchanged).
- [X] T004 [US1] API counterparties period (R3): `counterpartyData` counts bookings `from`–`min(to, today)` and returns those bounds; e2e in `apps/api/test/e2e/account-analysis-counterparties.e2e-spec.ts` (only bookings of the month, bounds in the response, range-only unchanged).
- [X] T005 [US1] Toolbar period mode: `apps/web/app/components/account-analysis/AnalysisToolbar.vue` shows the range buttons and a "Zeitraum" button (`analysis-period-mode`) that enters the current month; in period mode it renders the shared `apps/web/app/components/common/PeriodBar.vue` with test-id prefix `analysis-period` (Monat/Quartal/Jahr, ‹ ›, "Aktueller …", five-year dropdown, `›` disabled at the current period, wraps into two rows at 360 px); choosing a range leaves period mode; German keys `accountAnalysis.period.*` in `apps/web/i18n/locales/de.json`; component tests in `apps/web/tests/analysis-period.spec.ts` (mode switch, prev/next/current, range button clears `from`/`to`).
- [X] T006 [US1] Überblick in period mode: `apps/web/app/pages/analysis/index.vue` and `apps/web/app/components/account-analysis/AnalysisKpis.vue` show the period sums (`kpi-income`, `kpi-consumption`, `kpi-saved`, savings rate, change), the averages `kpi-avg-income` / `kpi-avg-consumption` only for quarter/year, the month-end tile only when the period contains today, empty state instead of zero tiles for a period before the first booking; `AccountBalanceChart.vue` covers only the period; component tests in `apps/web/tests/analysis-overview.spec.ts`.
- [X] T007 [US1] Gegenparteien in period mode: `apps/web/app/pages/analysis/counterparties.vue` passes `from`/`to`, row drill-down opens `/transactions` with the period's `from`/`to` and the accounts, empty state for an empty period; component tests in `apps/web/tests/analysis-counterparties.spec.ts`.
- [X] T008 [US1] Playwright `e2e/us019-overview.spec.ts`: Q1 (Zeitraum → current month, ranges still there), Q2 (past month equals its Geldfluss row, no month end), Q3 (Quartal/Jahr averages), Q4 (switch to Gegenparteien and reload keep the period; drill-down address), Q5 (1J removes the period), Q6 (start day 25 → 25.11.–24.12.; restore the setting afterwards); at most 3 clicks to a month of the last five years (SC-001); desktop and mobile projects.

## Phase 3: User Story 2 – Geldfluss: pick a month (P1)

**Goal**: selected month highlighted with a detail card; chart keeps or widens its range.

**Independent test**: quickstart Q7, Q8.

- [X] T009 [US2] API flow widening (R3): `flow` accepts `from`; when the month containing `from` lies before the range start, the months start there; otherwise the range applies; e2e in `apps/api/test/e2e/account-analysis-flow.e2e-spec.ts` (range 6m + `from` 10 months back → months include it; `from` inside the range → unchanged).
- [X] T010 [US2] Geldfluss month detail (R6): `apps/web/app/pages/analysis/flow.vue` uses the toolbar period mode; new `apps/web/app/components/account-analysis/FlowMonthCard.vue` (`flow-month-card`: income, consumption, saved, saldo, savings rate, change against the same month a year earlier or "–", link `flow-month-bookings` to `/transactions?from&to&accounts`; quarter/year: the sums of the period); `FlowChart.vue` highlights the selected month(s) and a bar click selects a month instead of navigating; `FlowTable.vue` marks `flow-row-<from>` with `data-selected` and a row click selects; German keys; component tests in `apps/web/tests/analysis-flow.spec.ts` (bar click, row click, card values, link address).
- [X] T011 [US2] Playwright `e2e/us019-flow.spec.ts`: Q7 (bar then row selects, card figures equal the row, prior-year change, "Buchungen ansehen" opens transactions), Q8 (month older than the range widens the chart), US2 scenario 4 (switch to Überblick and back keeps the month).

## Phase 4: User Story 3 – Prognose for past and next months (P2)

**Goal**: review of past months/years "as of day 5" and a projection of the next period.

**Independent test**: quickstart Q9–Q11.

- [X] T012 [US3] Forecast with an explicit period (R4, R5): `apps/api/src/modules/contracts/forecast.service.ts` `forecast(query, today, period?)` keeps the period independent of `today`; new projection for the next period (`today` = end of the current period, `balanceTodayCents` = expected balance at the current period end, no actual rows or course, no overdue rule, variable spending = usual amount of the whole period, `mode: 'next'`); `forecast.controller.ts` accepts `from` (current or next period only, else 400); unit tests in `apps/api/test/unit/forecast.spec.ts` (a payment expected on the last day of this month is not counted again in the next month; next start balance equals the current expected end); e2e in `apps/api/test/e2e/forecast.e2e-spec.ts` (`mode`, 400 for two periods ahead or the past).
- [X] T013 [US3] Review endpoint (R4): `GET /api/account-analysis/forecast/review?scope=month|year&from=&accounts=` in `forecast.controller.ts`/`forecast.service.ts`: `actual` = forecast with today = period end; month: `asOf` = forecast with today = `from` + 4 days, `asOfDate`, `inRange` = actual end balance within `asOf.rangeCents`, `asOf: null` with `reason: 'no-data'` when the selection had no bookings before that day; year: `months[]` per data-model.md; 400 for a period that has not ended; e2e `apps/api/test/e2e/forecast-review.e2e-spec.ts` (shape, no-data case, year with 12 months, SC-004: for 6 past demo months `asOf` equals `GET /forecast` computed with that day as today, 0 cent difference); perf entry in `apps/api/src/scripts/perf.ts` (month < 500 ms, year < 1 s).
- [X] T014 [US3] Prognose switcher and next month: `apps/web/app/pages/analysis/forecast.vue` gets a period bar `forecast-period` (month for "Dieser Monat", year for "Dieses Jahr"; `‹` unlimited, `›` up to the next period only; dropdown five years back plus the next period); `from` in the address; next period shows the badge `forecast-next` ("Vorausschau"), only expected values and no actual column in `ForecastTable.vue` / `ForecastChart.vue`; German keys `forecast.next`; component tests in `apps/web/tests/analysis-forecast.spec.ts`.
- [ ] T015 [US3] Prognose review view: new `apps/web/app/components/account-analysis/ForecastReview.vue` (`forecast-review`): rows `review-row-<key>` with actual, "erwartet am 5." and difference; chart with the actual course plus the then expected course and range; note `forecast-review-inrange`; `forecast-review-nodata` when `asOf` is null; year: months `review-month-<from>`; the page states that contracts and expected amounts are read as stored today; German keys `forecast.review.*`; component tests in `apps/web/tests/analysis-forecast-review.spec.ts`.
- [ ] T016 [US3] Playwright `e2e/us019-forecast.spec.ts`: Q9 (‹ to a past month: actual, expected, difference, in-range note), Q10 (› to the next month: badge, no actual column, › disabled beyond), Q11 (year ‹: per-month comparison).

## Phase 5: Polish

- [ ] T017 Layout guard and responsiveness: add Analyse pages with `?from&to` (Überblick, Geldfluss with card, Gegenparteien) and Prognose past/next to `e2e/pages.ts` / `e2e/layout-guard.spec.ts`; 360 px light and dark without sideways overflow (SC-005, Q12); any horizontally scrolling table keeps a sticky first column.
- [ ] T018 Quickstart run and docs: run `pnpm lint; pnpm format:check; pnpm typecheck; pnpm test; pnpm test:e2e`, fill the status of Q1–Q12 in `specs/019-analysis-period/quickstart.md`, set spec status to Implemented, sync the issue checklist.

## Dependencies

- T001 → T002 and every API task (T003, T004, T009, T012, T013).
- T002 → all web tasks (T005–T007, T010, T014, T015).
- US1: T003 ∥ T004 → T005 → T006 → T007 → T008. MVP.
- US2: T009 → T010 → T011; needs T005 (toolbar period mode).
- US3: T012 → T013 → T014 → T015 → T016; independent of US1/US2 apart from T002.
- T017, T018 last.

## Parallel Opportunities

- T003 and T004 (different service methods, separate e2e files).
- T009 and T012 can start right after T001 (separate modules).
- US3 can run in parallel with US2 once T002 is done; commits stay one per task on one branch.

## Implementation Strategy

1. Foundation T001–T002.
2. MVP: US1 (period in Überblick and Gegenparteien) – usable on its own.
3. US2 Geldfluss month detail (P1).
4. US3 Prognose review and projection (P2).
5. Polish T017–T018; release later through the 015 runbook.
