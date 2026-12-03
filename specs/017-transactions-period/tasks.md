# Tasks: Period Switcher for Transactions (017)

**Input**: Design documents from `specs/017-transactions-period/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui.md, quickstart.md

**Tests**: included (Constitution IV). One commit per task; gates per commit: lint, format check, typecheck, shared/API/web unit tests, leak guard. Local dev server (web 3100 / API 3101) only; no deployment tasks (release follows the 015 runbook after the merge). No new dependencies.

## Phase 1: Foundational (blocking)

- [X] T001 Move the period bounds into the shared package (research R2): create `packages/shared/src/period.ts` with `Granularity`, `PeriodBounds`, `periodBounds(granularity, anchor, startDay = 1)` and `shiftPeriod(granularity, anchor, steps, startDay = 1)` moved unchanged from `apps/api/src/domain/period.ts` (with the private UTC helpers they need); export from `packages/shared/src/index.ts`; `apps/api/src/domain/period.ts` re-exports them so `budgets.service.ts`, `cashflow.service.ts`, `cashflow.ts` and the API tests stay unchanged; `apps/api/test/unit/period.spec.ts` and `budget-month-start.spec.ts` stay green.
- [X] T002 Add `matchPeriod(from, to, startDay)` (returns `{ granularity, bounds }` when `from`/`to` equal one month's, else one quarter's, else one year's bounds; else `null`) and `periodChoices(granularity, today, startDay, years = 5)` (periods of the last `years` calendar years up to the current one, newest first, `{ label, from, to }`) to `packages/shared/src/period.ts` (data-model.md); unit tests `packages/shared/test/period.spec.ts`: every month, quarter and year of five years round-trips through `periodBounds` → `matchPeriod` for start day 1 and 25; custom ranges, one empty date and both empty give `null`; choices for each granularity in December and January; bounds equal the API's former results (SC-003).

## Phase 2: User Story 1 – Pick a month without typing dates (P1) 🎯 MVP

**Goal**: month switcher above the bookings list writing `from`/`to`.

**Independent test**: quickstart Q1–Q4, Q8.

- [X] T003 [US1] Extract the visual bar of `apps/web/app/components/budget/PeriodSwitcher.vue` into `apps/web/app/components/common/PeriodBar.vue` (research R3; props: `label`, `range`, `choices`, `selectedKey`, `granularity`, `prevDisabled`, `nextDisabled`, `currentDisabled`, `currentLabel`, `testIdPrefix`; emits `prev`, `next`, `current`, `pick`, `update:granularity`; slot `actions`); the budget switcher uses it with test ids unchanged and its range text from the shared `periodBounds`; existing `apps/web/tests/period-picker.spec.ts` and budget e2e stay green.
- [X] T004 [US1] Composable `apps/web/app/composables/useBookingPeriod.ts` (research R1, data-model.md): derives `kind` (`all` | `period` | `custom`), `granularity`, `bounds`, `isCurrent` from `useBookingQuery` state `from`/`to` and `settings.budgetMonthStart` via `matchPeriod`; actions `previous`, `next`, `current`, `pick(from, to)`, `setGranularity`, `all` write only `set({ from, to })`; from `custom`/`all` the arrows start at the period containing `from` (or today); unit test `apps/web/tests/booking-period.spec.ts` with start day 1 and 25.
- [X] T005 [US1] Component `apps/web/app/components/transactions/BookingPeriodSwitcher.vue` using `PeriodBar` with test ids per contracts/ui.md (`booking-period-*`), label "Alle Buchungen" / period name / "Eigener Zeitraum", range text ("01.11. – 30.11.2026", "ab …"/"bis …"), "Alle" button in the `actions` slot (disabled while all); placed above `BookingsTable` in `apps/web/app/pages/transactions.vue`; German keys `periodPicker.all`, `periodPicker.allBookings`, `periodPicker.custom`, `periodPicker.since`, `periodPicker.until` in `apps/web/i18n/locales/de.json`; component test `apps/web/tests/booking-period-switcher.spec.ts` (labels, next and current disabled on the current month, "Alle" clears the dates).
- [X] T006 [US1] Playwright `e2e/us017-transactions-period.spec.ts`: opens with "Alle Buchungen" and the full list (Q1); pick a month → only its bookings, address has `from`/`to` (Q2); ‹ › and "Aktueller Monat" (Q3); budget month start 25 gives the same range as Budget for that month, setting restored afterwards (Q4); reload and back keep the period (Q8).

## Phase 3: User Story 2 – Quarter and year (P2)

**Goal**: same switcher for quarters and years.

**Independent test**: quickstart Q5.

- [X] T007 [US2] Granularity tabs in `BookingPeriodSwitcher.vue`/`useBookingPeriod.ts`: switching shows the period of the new granularity containing the current anchor (current period when "Alle"); "Aktuelles Quartal"/"Aktuelles Jahr" labels; picker lists quarters/years of five years; component test cases in `apps/web/tests/booking-period-switcher.spec.ts`; e2e case Q5 in `e2e/us017-transactions-period.spec.ts`.

## Phase 4: User Story 3 – Works with the other filters and links (P2)

**Goal**: one period for list, filter panel, tiles, links and export.

**Independent test**: quickstart Q6, Q7, Q9, Q10.

- [ ] T008 [US3] Check and, where needed, adjust `apps/web/app/components/transactions/BookingFilterPanel.vue` (Von/Bis show the switcher's dates when opened), `useBookingQuery` `reset()` (clears the period → "Alle"), the Ungeprüft tile link and the export URL in `BookingsTable.vue` (carry `from`/`to`); e2e cases Q6 (panel shows dates), Q7 (custom range → "Eigener Zeitraum", ‹ to the previous month), Q9 (category + Ungeprüft + export link contains `from`/`to`), Q10 (reset → "Alle Buchungen") in `e2e/us017-transactions-period.spec.ts`.

## Phase 5: Polish

- [ ] T009 Quickstart run Q1–Q12 on the dev server incl. 360 px light/dark (Q11) and the unchanged budget switcher (Q12); results in the status table of `specs/017-transactions-period/quickstart.md`; spec status "Implemented" in `specs/017-transactions-period/spec.md`.

## Dependencies

- T001 → T002 → T003 → T004 → T005 → T006 (US1).
- US2 (T007) needs T005.
- US3 (T008) needs T005; independent of T007.
- T009 last.

## Parallel Opportunities

- T003 (bar extraction) and T004 (composable) touch different files and could run in parallel after T002; commits stay one per task on one branch.
- T007 and T008 touch partly the same e2e file; run them one after another.

## Implementation Strategy

1. MVP: T001–T006 (month switcher that writes the existing filter).
2. Then US2 (quarter/year) and US3 (filter panel, reset, tile, export), each testable on its own.
3. Polish with the quickstart run; release later through the 015 runbook.
