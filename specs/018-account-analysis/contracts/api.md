# API Contracts: 018

All responses JSON, amounts integer cents, rates decimal strings (6 places) or `null`. DTOs as zod schemas in `packages/shared/src/schemas/account-analysis.ts` and `contracts.ts`. Every endpoint requires the owner session like the rest of the API. Invalid query or body → 400 with the zod issues; unknown id → 404.

## Common query

| Param | Values | Default |
|---|---|---|
| `accounts` | comma-separated account ids; only bank accounts (R1) are used, others ignored | all bank accounts |
| `range` | `6m`, `1y`, `3y`, `max` | `1y` |

## `GET /api/account-analysis/overview`

`{ accounts: {id, name, type, balanceCents}[], totalCents, changeCents, avgIncomeCents, avgConsumptionCents, savingsRate, reserveMonths: string|null, expectedMonthEndCents: number|null, history: {date, totalCents, byAccount: Record<id, cents>}[] }`

## `GET /api/account-analysis/flow`

`{ months: {label, from, to, incomeCents, consumptionCents, savedCents, saldoCents, savingsRate, incomeChange: string|null, consumptionChange: string|null, isCurrent}[] }` — oldest first; months follow the budget month start.

## `GET /api/account-analysis/forecast?scope=month|year&accounts=`

`{ scope, from, to, today, rows: {key, label, kind: 'income'|'fixed'|'variable'|'saving', actualCents, expectedCents, totalCents, expectedDate: string|null}[], incomeCents{actual,expected,total}, expenseCents{…}, surplusCents{…}, balanceTodayCents, expectedBalanceCents, rangeCents: {low, high}|null, lowest: {date, balanceCents}, course: {date, balanceCents, lowCents, highCents, actual: boolean}[], basisMonths: 0..3, belowLimit: boolean, limitCents: number|null, missing: ('variable'|'income')[] }`

## `GET /api/account-analysis/counterparties`

`{ payees: Row[], payers: Row[] }`, `Row = {key, name, count, sumCents, averageCents}` sorted by `sumCents` descending (absolute).

## `GET /api/account-analysis/interest`

`{ categories: {interest, fees, creditInterest: {id, name}|null}, years: {year, interestCents, feesCents, creditInterestCents, netCents}[], feeAccounts: {id, name, feesCents}[] }`

## Contracts

| Method + path | Body / result |
|---|---|
| `GET /api/contracts?status=active|cancelled` | `ContractRow[]`: stored fields + `monthlyCents`, `nextPaymentDate`, `cancellableBy: string|null`, `priceChange: {fromCents, toCents, date}|null`, `source: 'contract'|'insurance'`, `insuranceId?` |
| `GET /api/contracts/summary` | `{ monthlyCents, yearlyCents, incomeShare: string|null, cancellableSoon: number, byArea: {area, monthlyCents}[] }` (active contracts + insurance) |
| `GET /api/contracts/:id` | `ContractRow & { payments: {transactionId, date, amountCents, mode: 'auto'|'linked'}[] }` |
| `POST /api/contracts` | `ContractInput` (data-model rules) → 201 `ContractRow` |
| `PATCH /api/contracts/:id` | partial `ContractInput` → `ContractRow` |
| `POST /api/contracts/:id/cancel` | `{ endDate }` → `ContractRow` |
| `DELETE /api/contracts/:id` | 204 |
| `POST /api/contracts/:id/links` | `{ transactionId, mode: 'linked'|'unlinked' }` → 204; `DELETE …/links/:transactionId` removes the correction |
| `GET /api/contracts/suggestions` | `{key, counterparty, direction, interval, amountCents, count, firstDate, lastDate, area: guess}[]` |
| `POST /api/contracts/suggestions/:key/dismiss` | 204 |
| `GET /api/contracts/reminders` | `{contractId, name, cancellableBy}[]` |
| `POST /api/contracts/:id/reminder/dismiss` | stores the current `cancellableBy` → 204 |

Insurance rows (`source: 'insurance'`) are read-only: `PATCH`/`DELETE`/`cancel` on their ids → 404 (they live under `/api/insurance`).

## Expected amounts

| Method + path | Body / result |
|---|---|
| `GET /api/expected-amounts` | active ones, `{id, label, amountCents, direction, date, accountId}` |
| `POST /api/expected-amounts` | → 201 |
| `PATCH /api/expected-amounts/:id` | → 200 |
| `DELETE /api/expected-amounts/:id` | → 204 |

## Settings

`PATCH /api/settings` accepts `forecastLowerLimitCents: number|null` (≥ 0).

## Unchanged

Budget, cash-flow, insurance and transactions endpoints keep their contracts. `GET /api/transactions` is used for drill-downs with `from`, `to`, `accounts` and `q` (counterparty).
