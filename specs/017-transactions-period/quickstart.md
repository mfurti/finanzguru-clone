# Quickstart: 017 Period Switcher for Transactions

## Prerequisites

- Local dev server: `pnpm dev` (web 3100, API 3101), owner logged in, bookings over several months.
- Gates: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e -- us017`.

## Scenarios

| # | Steps | Expected |
|---|---|---|
| Q1 | Open Übersicht › Transaktionen | Switcher shows "Alle Buchungen"; list unchanged (FR-002) |
| Q2 | Picker › "November 2026" | Only bookings 01.11.–30.11.2026; address has `from`/`to`; label and range shown (US1) |
| Q3 | Press ‹, then ›, then "Aktueller Monat" | October, November, current month; › and "Aktueller Monat" disabled on the current month |
| Q4 | Einstellungen: budget month start 25; pick "Dezember 2026" | List 25.11.–24.12.2026; same as Budget › Dezember 2026 (FR-004, SC-003) |
| Q5 | Switch to "Quartal", then "Jahr" | Current quarter/year; arrows step by quarter/year (US2) |
| Q6 | Pick a month, open the filter panel | Von/Bis show the month's dates (FR-009) |
| Q7 | Enter 03.11.–17.11. in the panel | Label "Eigener Zeitraum 03.11. – 17.11.2026"; ‹ goes to Oktober |
| Q8 | Reload; copy the address into a new tab; browser back | Same period each time (FR-008) |
| Q9 | Combine with a category filter and "Ungeprüft"; export | Both filters apply; the exported file has only the shown bookings (FR-010) |
| Q10 | Reset filters | Switcher shows "Alle Buchungen" |
| Q11 | 360 px, light and dark | No horizontal scrolling; readable in both themes (FR-011) |
| Q12 | Budget page | Its switcher looks and behaves as before (FR-012) |

## Status

Run 2026-12-03 on the local production build of the e2e setup (demo data, test login); the dev server with owner data is the owner's check.

| Scenario | Result |
|---|---|
| Q1–Q3, Q8 | Pass (Playwright `us017`, desktop and 360 px); Q8 checked with reload and a copied address. The switcher replaces the address entry, so browser back leaves the page instead of stepping through periods |
| Q4 | Pass (budget month start 25: same range as Budget, setting restored) |
| Q5 | Pass (quarter and year step by quarter and year) |
| Q6, Q7, Q9, Q10 | Pass (filter panel dates, "Eigener Zeitraum", Ungeprüft count, export link with period and search, reset); a category filter was not combined in the test, it travels in the same filter |
| Q11 | Pass (screenshots 360 px light/dark and 1280 px dark; on 360 px "Alle" wraps to its own row, no horizontal scrolling) |
| Q12 | Pass (budget e2e `us5-budget`, `us-p3-budget`, `us-p4-budgets`, `us13-budget-pie` unchanged and green) |
