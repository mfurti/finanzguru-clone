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

To be filled after implementation.
