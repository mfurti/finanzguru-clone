# Data Model: 018

All amounts integer cents (EUR). Dates `YYYY-MM-DD`. Ids are text UUIDs like the other tables. Migration `0016_contracts.sql`.

## New tables

### `contract`

| Column | Type | Rule |
|---|---|---|
| `id` | text PK | |
| `name` | text, not null | 1–80 chars |
| `counterparty` | text, not null | 1–200 chars; matched normalized (R4) |
| `area` | text, not null | one of `CONTRACT_AREAS`: `housing`, `telecom`, `streaming`, `leisure`, `education`, `mobility`, `energy`, `loans`, `other` (insurance is never stored here) |
| `category_id` | text, nullable | FK `category.id`, on delete set null |
| `amount_cents` | integer, not null | > 0 |
| `direction` | text, not null | `out` (default) or `in` |
| `interval` | text, not null | `PREMIUM_INTERVALS`: `monthly`, `quarterly`, `semiannual`, `annual` |
| `account_id` | text, nullable | FK `account.id` (bank account, R1); null = any bank account |
| `start_date` | text, not null | |
| `minimum_term_months` | integer, nullable | 1–120 |
| `notice_months` | integer, not null, default 0 | 0–24 |
| `renewal` | text, not null, default `monthly` | `monthly` (monthly cancellable after the term) or `extend` |
| `renewal_months` | integer, nullable | required when `renewal = extend`, 1–60 |
| `contract_number` | text, nullable | ≤ 60 |
| `note` | text, nullable | ≤ 2000 |
| `reminder_days` | integer, not null, default 14 | 0–90 |
| `reminder_dismissed_for` | text, nullable | the "kündbar bis" date whose reminder was dismissed (R8) |
| `cancelled_at` | text, nullable | set when marked as cancelled |
| `end_date` | text, nullable | required when cancelled; after it the contract is "Gekündigt" |
| `created_at` | text, not null | |

States: **active** (`cancelled_at` null, or `end_date` ≥ today) → **cancelled** (`end_date` < today). A cancelled contract with a future end date stays in the totals until that date.

### `contract_payment_link`

Owner corrections only; automatic links are computed (R6).

| Column | Type | Rule |
|---|---|---|
| `contract_id` | text, not null | FK `contract.id`, on delete cascade |
| `transaction_id` | text, not null | FK `transaction.id`, on delete cascade |
| `mode` | text, not null | `linked` (force) or `unlinked` (exclude) |
| PK | (`contract_id`, `transaction_id`) | |

### `contract_suggestion_dismissal`

| Column | Type | Rule |
|---|---|---|
| `key` | text PK | `<normalized counterparty>|<direction>|<interval>` |
| `dismissed_at` | text, not null | |

### `expected_amount`

| Column | Type | Rule |
|---|---|---|
| `id` | text PK | |
| `label` | text, not null | 1–80 |
| `amount_cents` | integer, not null | > 0 |
| `direction` | text, not null | `in` or `out` |
| `date` | text, not null | |
| `account_id` | text, nullable | FK `account.id`; null = first selected/any bank account |
| `created_at` | text, not null | |

Active while no matching booking exists (same direction, amount ±10 %, booking date within ±7 days, same account when set) and today ≤ `date` + 7 days.

## Changed

- Owner settings (014, key/value `user_setting`): new key `forecastLowerLimitCents` (integer ≥ 0 or null = no limit), added to the settings schema and its defaults.
- Default categories (seed and, when missing, migration): "Einnahmen › Zinsen", "Bank und Kredit › Kreditzinsen"; default rules for both (R14).

## Derived (not stored)

| Name | Rule |
|---|---|
| Bank account | account type in `checking`, `savings`, `credit_card`, `cash` (R1) |
| Month row | per period (budget month start): `incomeCents`, `consumptionCents` (= expense − saved), `savedCents`, `saldoCents` (= income − expense), `savingsRate` ((income − consumption) ÷ income, 6 decimals, null when income 0), prior-year change of income and consumption |
| Monthly equivalent | amount × {monthly 1, quarterly 1/3, semiannual 1/6, annual 1/12}, half-even to the cent; insurance premiums the same way |
| Kündbar bis / next payment | `packages/shared/src/contract-dates.ts` (R5) |
| Linked payments, price change | R6 |
| Reminder due | R8 |
| Suggestion | `detectRecurring(minCount 3)` minus contracts, insurance providers and dismissals (R4) |
| Regular income | incoming recurring series and `in` contracts (R7) |
| Forecast | R7: per period `actual`, `expected`, `total` for income rows, fixed costs, variable; `expectedBalanceCents`, `rangeCents {low, high}`, `lowest {date, balanceCents}`, `course[]`, `basisMonths`, `belowLimit` |
| Counterparty row | normalized key, display name, `count`, `sumCents`, `averageCents` (half-even), direction |
| Interest row | per year: `interestCents`, `feesCents`, `creditInterestCents`, `netCents`; accounts with fees in the last 12 months |
