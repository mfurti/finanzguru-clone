# Quickstart: 019 validation

## Prerequisites

Local dev server or the E2E server with demo data; desktop and 360 px; light and dark.

## Automated

```powershell
pnpm lint; pnpm format:check; pnpm typecheck
pnpm test
pnpm test:e2e
```

## Scenarios

| # | Story | Steps | Expected |
|---|---|---|---|
| Q1 | US1 | Überblick → "Zeitraum" | Current month selected; period bar like in Transaktionen; ranges still available |
| Q2 | US1 | Pick a past month | Tiles show that month's sums (equal to its Geldfluss row), change within the month, chart only that month; no expected month end |
| Q3 | US1 | Quartal / Jahr | Sums plus averages per month |
| Q4 | US1 | Switch to Gegenparteien, reload | Same period selected; lists only that period; row opens transactions with the period |
| Q5 | US1 | Choose 1J again | Period removed; rolling range shown |
| Q6 | US1 | Budget month start 25, pick Dezember | 25.11.–24.12. |
| Q7 | US2 | Geldfluss: click a bar, then a row | Month highlighted; detail card with figures and prior-year change; "Buchungen ansehen" opens transactions |
| Q8 | US2 | Pick a month older than the range | Chart widens to include it |
| Q9 | US3 | Prognose: ‹ to a past month | Actual next to "erwartet am 5." with difference; in-range note |
| Q10 | US3 | Prognose: › to the next month | Projection badge; only expected values; start = expected month end of this month; › disabled beyond |
| Q11 | US3 | Prognose year: ‹ to last year | Actual year with per-month comparison |
| Q12 | all | 360 px, light/dark | No sideways overflow |

## Status

Run on 2026-12-06 on the local E2E server (demo data, ports 3200/3201) with the full Playwright suite (236 passed, desktop and 360 px mobile; the rest are viewport-specific skips), all unit tests (shared 56, web 247, API 779) and screenshots of Überblick, Geldfluss and Prognose (past and next month) in light and dark mode at 1280 px and 360 px.

| # | Result | Covered by |
|---|---|---|
| Q1–Q6 | Pass | `e2e/us019-overview.spec.ts`; SC-002 (period sums equal the Geldfluss row for each of the last 12 months, 0 cent) in `apps/api/test/e2e/account-analysis-overview.e2e-spec.ts` |
| Q7–Q8 | Pass | `e2e/us019-flow.spec.ts`; `e2e/us018-flow.spec.ts` now opens the bookings through the month card |
| Q9–Q11 | Pass | `e2e/us019-forecast.spec.ts`; SC-004 (forecast "as of day 5" equals the forecast computed on that day for 6 demo months) in `apps/api/test/e2e/forecast-review.e2e-spec.ts`; no double counting in the next month in `apps/api/test/e2e/forecast.e2e-spec.ts` |
| Q12 | Pass | `e2e/layout-guard.spec.ts` (375/768/1440 px), `e2e/responsive.spec.ts` (360 px, light and dark), `e2e/hydration.spec.ts` |

Performance (perf seed, p95): overview for a month 10 ms, next-month forecast 17 ms, month review 18 ms, year review 230 ms (targets 500 ms / 1 s).

Deviation from R1: choosing a period keeps `range` in the address as the chart range of Geldfluss; Überblick and Gegenparteien ignore it while `from`/`to` are set (research.md R1 updated).

Left to the owner: a look at the periods and the forecast review with the real accounts on the dev server.
