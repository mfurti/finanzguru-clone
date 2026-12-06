# API Contracts: 019

Extends 018 (`specs/018-account-analysis/contracts/api.md`). Unchanged without the new parameters.

## Common query

`accounts`, `range` as before, plus optional `from`, `to` (`YYYY-MM-DD`). Both set → period mode for overview and counterparties; only one, or `from > to` → 400.

## `GET /api/account-analysis/overview`

Additional field `period: null | { from, to, incomeCents, consumptionCents, savedCents, saldoCents, savingsRate, months, avgIncomeCents, avgConsumptionCents }`. In period mode `history` covers `from`–`min(to, today)`, `changeCents` is the change within the period, `expectedMonthEndCents` is `null` unless the period contains today.

## `GET /api/account-analysis/counterparties`

Period mode counts bookings `from`–`min(to, today)`; `from`/`to` in the response are the counted bounds.

## `GET /api/account-analysis/flow`

`from` (optional) widens the months so that the month containing `from` is included; `range` applies otherwise.

## `GET /api/account-analysis/forecast`

Optional `from`: the start of the period to forecast. Allowed: the current period (default) or the next one; anything else → 400. Response adds `mode: 'current' | 'next'`.

## `GET /api/account-analysis/forecast/review?scope=month|year&from=&accounts=`

For a period that ended before today (else 400).

`{ scope, from, to, label, actual: AnalysisForecast, asOf: AnalysisForecast | null, asOfDate: string | null, inRange: boolean | null, reason: 'no-data' | null, months: ReviewMonth[] }` – for `scope=month`, `asOf` is the forecast computed with today = day 5 of the month; for `scope=year`, `asOf` is `null` and `months` holds one comparison per month (data-model.md).
