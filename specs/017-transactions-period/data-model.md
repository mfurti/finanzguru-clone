# Data Model: 017

No database or API change. The period is the existing booking filter `from`/`to` (ISO dates, inclusive) in the address of Übersicht › Transaktionen.

## Period selection (derived, not stored)

| Field | Type | Rule |
|---|---|---|
| `kind` | `all` \| `period` \| `custom` | `all` when `from` and `to` are empty; `period` when they equal the bounds of one month, quarter or year for the budget month start; else `custom`. |
| `granularity` | `month` \| `quarter` \| `year` | Inferred for `period` (month checked first, then quarter, then year); otherwise the tab the owner chose, default `month`. |
| `bounds` | `{ from, to, label }` | From the shared `periodBounds(granularity, anchor, startDay)`; label German ("November 2026", "Q4 2026", "2026"). |
| `isCurrent` | boolean | The shown period contains today. |

## Shared helpers (`packages/shared/src/period.ts`)

| Function | Rule |
|---|---|
| `periodBounds(granularity, anchor, startDay = 1)` | Moved unchanged from the API (`startDay` 1–28; a start day above 1 begins the period on that day of the previous month). |
| `shiftPeriod(granularity, anchor, steps, startDay = 1)` | Moved unchanged. |
| `matchPeriod(from, to, startDay)` | Returns `{ granularity, bounds }` when `from`/`to` equal one period's bounds, else `null`. |
| `periodChoices(granularity, today, startDay, years = 5)` | Periods of the last `years` calendar years up to the current one, newest first, each `{ label, from, to }`. |
