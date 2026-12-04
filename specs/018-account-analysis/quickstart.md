# Quickstart: 018 validation

## Prerequisites

- Local dev server: `pnpm dev` (web 3100, API 3101) with the demo data (`pnpm --filter api db:seed` after `db:migrate`); login with the local dev login.
- Desktop browser plus a 360 px viewport; light and dark mode.

## Automated

```powershell
pnpm lint; pnpm format:check; pnpm typecheck
pnpm test
pnpm test:e2e
```

## Scenarios

| # | Story | Steps | Expected |
|---|---|---|---|
| Q1 | US1 | Open the app | Main navigation: Übersicht · Analyse · Investments · Budget · Versicherung |
| Q2 | US1 | Analyse › Überblick, range 1J | Seven tiles with values; balance chart with one line per bank account and the total; no depot in the filter |
| Q3 | US1 | Account filter: only Tagesgeld; switch to Geldfluss | All figures change; filter and range stay in the address and in the new view |
| Q4 | US2 | Geldfluss, 1J | 12 months; for one month compare income/expenses with Übersicht › Transaktionen of that month: 0 cent difference; a transfer between two own accounts is neither income nor expense; a depot saving appears as "gespart" |
| Q5 | US2 | Select a month bar | Transactions open with that month and accounts |
| Q6 | US3 | Verträge › Vorschläge › "Als Vertrag anlegen" for a demo subscription | Form prefilled; after saving it is under Aktiv with linked payments |
| Q7 | US3 | New contract: start 01.02.2025, 24 months, notice 1 month | "Vertragsende 31.01.2027, kündbar bis 31.12.2026"; set the reminder lead time so the reminder is due: banner on Übersicht; dismiss it |
| Q8 | US3 | Demo insurance | Listed under "Versicherungen", badge "aus Versicherung", no edit; totals include it |
| Q9 | US3 | Unlink a payment, mark a contract as cancelled with a past end date | Payment leaves the list; contract moves to Gekündigt and leaves the totals |
| Q10 | US4 | Prognose, Dieser Monat | Table with Ist/erwartet/Monat; expected balance with range; chart with lowest point; label "Schätzung" |
| Q11 | US4 | Add an expected income for the 24th; set a lower limit above the lowest point | Income appears as expected; warning with date |
| Q12 | US4 | Switch to Dieses Jahr | Expected yearly surplus and balance on 31.12. |
| Q13 | US5 | Budget | Navigation "Kategorien & Budgets", "Sankey"; one list with budget bars; "＋ Budget festlegen" on a row without budget; `/budget/budgets` opens the new view with the same period |
| Q14 | US6 | Gegenparteien | Payees and payers sorted by sum; a row opens filtered transactions |
| Q15 | US7 | Zinsen & Gebühren | Rows per year; account with fees named; empty state without such bookings |
| Q16 | US8 | Investments › Buchungen at 1280 × 800 | Filter in the card header; page switcher visible without page scroll; header row sticky |
| Q17 | US9 | Hover checkboxes in account filter, column panel, dashboard customisation, bookings list, category window | Light row background and ring; keyboard focus ring unchanged; no sticky highlight on touch |
| Q18 | all | 360 px, light and dark | No sideways page overflow; tables scroll inside their cards |

## Status

To be filled after implementation (which scenarios were run, on which data, what is left to the owner).
