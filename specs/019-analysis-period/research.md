# Research: Choose a Period in Analyse (019)

## R1 – Where the selection lives

- **Decision**: period mode is `?from=YYYY-MM-DD&to=YYYY-MM-DD` in the address of Überblick, Geldfluss and Gegenparteien (like Übersicht › Transaktionen, 017); choosing a range removes `from`/`to`; choosing a period keeps `range` in the address, where it only sets the chart range of Geldfluss (R6) – Überblick and Gegenparteien ignore it while `from`/`to` are set. The granularity and label are derived with the shared `matchPeriod(from, to, startDay)`; no match → "Eigener Zeitraum". The section navigation keeps `accounts`, `range`, `from`, `to`.
- **Rationale**: FR-008; drill-downs to Übersicht › Transaktionen use the same `from`/`to`; one source of truth.
- **Alternatives**: `period=2026-11` (second format next to `from`/`to`).

## R2 – Period switcher

- **Decision**: a composable `useAnalysisPeriod()` on top of `useAnalysisQuery()` with the same API as `useBookingPeriod` (017: `kind`, `granularity`, `bounds`, `isCurrent`, `nextDisabled`, `previous`, `next`, `current`, `pick`) plus `toRange(range)`; the UI is the shared `PeriodBar` (test ids `analysis-period-*`). The toolbar shows the range buttons and a "Zeitraum" button that switches to the current month.
- **Rationale**: same look and behaviour as 017 (spec assumption), no new component logic.

## R3 – API for a period

- **Decision**: the common analysis query accepts optional `from`/`to` (valid dates, `from ≤ to`). When both are set they replace `range` for **overview** and **counterparties**:
  - overview: history from `from` to `min(to, today)`; `changeCents` = end balance − balance on the day before `from`; new `period` block `{ incomeCents, consumptionCents, savedCents, saldoCents, savingsRate, months, avgIncomeCents, avgConsumptionCents }` (sums of the period via `sumsBetween`, averages per budget month for quarters/years); `reserveMonths` keeps the last 12 complete months; `expectedMonthEndCents` only when `from ≤ today ≤ to`.
  - counterparties: bookings `from`–`min(to, today)`.
  - **flow**: `from` only widens the months so that the selected month is included (FR-004), the range otherwise applies.
- **Rationale**: one query shape; existing range behaviour unchanged when `from`/`to` are absent.

## R4 – Prognose for past months ("as of day 5")

- **Decision**: new `GET /api/account-analysis/forecast/review?scope=month|year&from=` for a period that ended before today:
  - `actual` = `ForecastService.forecast(query, today = period.to, period)` – everything is actual, nothing expected.
  - month: `asOf` = `forecast(query, today = period.from + 4 days, period)`, `asOfDate`, `inRange` = actual end balance within `asOf.rangeCents`; `asOf` is `null` (with reason) when the selection had no bookings before that day.
  - year: `months[]` = the same comparison per month of the year (label, expected surplus, actual surplus, inRange).
  - The forecast service gets an optional explicit period, so a past date can be "today" while the period stays that month. Contracts and expected amounts are read as stored today (spec assumption); bookings and linked payments are limited to the "as of" date (already in place via `upTo`).
- **Rationale**: FR-006, SC-004; reuses the existing calculation with its `today` parameter.

## R5 – Next month forward forecast

- **Decision**: `GET /api/account-analysis/forecast?scope=month&from=<next month start>` (or the next year) returns a **projection**: `today` = end of the current period, `balanceTodayCents` = expected balance at the end of the current period (current forecast), no actual rows, no actual course; expected events after the current period end; the overdue rule (late payments count tomorrow) is switched off so a payment expected at the end of the current month is not counted twice; variable spending = usual amount of the whole period. Response gets `mode: 'current' | 'next'`.
- **Rationale**: FR-007; same rows and chart as the current month.

## R6 – Geldfluss month detail

- **Decision**: in period mode with granularity month, Geldfluss highlights that month (bar colour, row background) and shows `FlowMonthCard` with the month's figures, the prior-year comparison and "Buchungen ansehen"; bar and row clicks select a month (they no longer navigate directly). Quarter/year selections show the months of that period highlighted and a card with the sums. The API call passes `from` so the chart includes the month.
- **Rationale**: spec US2; the drill-down stays available in the card.

## R7 – Limits

- **Decision**: Überblick/Gegenparteien/Geldfluss: dropdown of the last five years (017 `periodChoices`), `›` disabled at the current period. Prognose: `›` allowed up to the next period (`next` mode), `‹` unlimited; dropdown of five years back plus the next period.
- **Rationale**: FR-005; past months beyond the data show the "no data" state (edge case).
