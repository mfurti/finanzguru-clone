# Data Model: 019

No database change. Everything is derived.

## Selected period (address)

| Field | Rule |
|---|---|
| `from`, `to` | ISO dates, `from ≤ to`; together they replace `range`. Invalid or one-sided values are ignored (range mode). |
| `granularity`, `label` | `matchPeriod(from, to, budgetMonthStart)` (017); no match → "Eigener Zeitraum". |
| `isCurrent` | `from ≤ today ≤ to`. |

## Overview period block (`period`, only with `from`/`to`)

| Field | Rule |
|---|---|
| `incomeCents`, `consumptionCents`, `savedCents`, `saldoCents`, `savingsRate` | `sumsBetween(bookings, from, min(to, today))` (018 R2). |
| `months` | Number of budget months in the period (1, 3 or 12; custom: started months). |
| `avgIncomeCents`, `avgConsumptionCents` | Sums ÷ `months`, half-even; equal to the sums for one month. |
| `changeCents` | Balance at `min(to, today)` − balance on the day before `from`. |

## Forecast modes

| Mode | When | Content |
|---|---|---|
| `current` | period contains today | as in 018 |
| `next` | the period right after the current one | projection: start balance = expected balance at the end of the current period; only expected rows; no overdue rule |
| review | period ended before today | `actual` (forecast with today = period end) and, per month, `asOf` (forecast with today = day 5 of the month) |

## Review month row (year review)

`{ label, from, to, expectedSurplusCents | null, actualSurplusCents, expectedBalanceCents | null, actualBalanceCents, inRange | null }`
