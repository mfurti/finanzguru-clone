# Research: Analyse for the Bank Accounts (018)

## R1 – Which accounts are "bank accounts"

- **Decision**: account types `checking`, `savings`, `credit_card` and `cash`. `depot` and `reference` (the broker's cash account, child of a depot) stay in Investments. Archived accounts follow the existing 014 setting, like every other sum.
- **Rationale**: the spec's "every account that is not a depot"; the reference account belongs to the broker and its buys/sells are investment flows.
- **Alternatives**: include `reference` (mixes broker cash into the bank view).

## R2 – Income, expenses, saved, savings rate

- **Finding**: `domain/cashflow.ts` `totals()` ignores transfers and depot-type bookings; outflows to a category of kind `savings` count as expense and additionally as "Gespart"; budget savings rate = saved ÷ income.
- **Decision**: Analyse reuses `relevant()`/`totals()` for every number, so its months match the budget to the cent. It shows four values: Einnahmen (`incomeCents`), Ausgaben = `expenseCents − savedCents` (consumption), Gespart (`savedCents`) and Saldo (`incomeCents − expenseCents`, the change of the account balance from bookings). Analyse's Sparquote = (Einnahmen − Ausgaben) ÷ Einnahmen, i.e. everything not consumed (saldo plus saved). The page explains the definition in a tooltip; the budget keeps its own rate.
- **Finding (T003)**: a savings plan paid from the checking account is a `transfer` to the broker cash account (demo "Sparplan"); the budget ignores transfers and counts depot buys only when the broker cash account is selected, which Analyse never does (R1).
- **Addition**: a transfer whose counterparty IBAN or name equals one of the owner's depot or broker cash accounts counts as saved (outflow) or as taken out of savings (inflow, negative saved). Saldo = income − consumption − saved, which equals the sum of the counted bookings.
- **Rationale**: spec Terms ("savings into the depot count as saved, not as expense") and SC-002 (0 cent difference to the bookings).
- **Alternatives**: a new classification (two diverging rule sets); reuse the budget rate saved ÷ income (ignores money left on the account).

## R3 – Balance history

- **Decision**: reuse `OverviewService.dailyTotals(refs, range)` (already used by the account detail chart) per selected account and summed; ranges 6M/1J/3J/Max map to `from` dates; Max starts at the first booking of the selection.
- **Rationale**: same values as the account detail page and the net-worth chart.

## R4 – Recurring payments (contract suggestions, regular income)

- **Finding**: `domain/insurance-suggestions.ts` detects insurance premiums: same normalized counterparty, all gaps in one interval band (monthly 23–38 days, quarterly 80–100, semiannual 170–195, annual 350–380), amounts within ±10 % of the last one, minimum 2 bookings.
- **Decision**: extract the band logic into `domain/recurring.ts` (`detectRecurring(bookings, { minCount, direction })`) and keep `detectInsuranceSuggestions` as a thin wrapper with `minCount: 2`. Contract suggestions use `minCount: 3`, both directions; incoming series are "regular income" for the Prognose. Series whose normalized counterparty matches an insurance provider or an existing contract are skipped; dismissed keys are kept in `contract_suggestion_dismissal`.
- **Rationale**: one detector, existing tests stay green; FR-011.

## R5 – "Kündbar bis" and next payment

- **Decision** (pure function in `packages/shared/src/contract-dates.ts`, used by API and form preview):
  - Without minimum term: next possible end = end of the current interval period; with a notice period of n months, "kündbar bis" = that end − n months (moved forward by whole intervals until it is ≥ today).
  - With minimum term m months from `startDate`: first end = start + m months − 1 day. Before it: "kündbar bis" = first end − notice. After it: renewal `monthly` → like "without minimum term" with monthly periods; renewal `extend` k months → ends at first end + j·k months, the first one whose "kündbar bis" ≥ today.
  - Notice 0 → "kündbar bis" = the end date itself.
  - Next payment = last linked payment date + interval (a month-end payment stays at the month end); without a linked payment the start date stepped by the interval up to today, clamped to month end (31.01 + 1 month = 28/29.02). (T019: stepping from the start date also after a payment put the rent of a contract started on the 20th, paid on the 3rd, a second time into the month.)
- **Rationale**: SC-003 needs a deterministic, testable rule.

## R6 – Linking payments to contracts

- **Decision**: links are computed on read: a booking belongs to a contract when its normalized counterparty equals the contract's, its account is the contract's account (when set), its sign matches the direction and its amount is within ±10 % of the contract amount, after the contract's start (minus 7 days). The owner's corrections are stored in `contract_payment_link` with `mode` `linked` (force) or `unlinked` (exclude). Price change = two consecutive linked payments with different amounts (> 0 cents); the latest change is shown.
- **Rationale**: no background job, new bookings link immediately (FR-012); only overrides are data.
- **Alternatives**: store every link at import (needs hooks in import, sync and manual entry).

## R7 – Prognose

- **Decision** (pure `domain/forecast.ts`, input: today, period bounds, balance today, bookings of the selected accounts, contracts + insurance with next due dates, regular incomes, expected amounts, savings series):
  - Actual = `totals()` from period start to today, split into income per source, fixed costs (bookings linked to contracts/insurance) and variable.
  - Expected income = regular income series with no booking in the period yet, on their usual day-of-month and last amount; plus owner-entered incoming expected amounts.
  - Expected fixed costs = active contracts/insurance whose next payment falls in (today, period end].
  - Expected savings = recurring outflows to the depot/savings category, same rule.
  - Variable estimate = usual spending of the whole period minus what was already spent in it: per-day average of the last 3 complete months × days of the period − actual variable so far (not below 0), spread evenly over the remaining days. Range = the same with the cheapest and the most expensive per-day value of the last 12 complete months. Fewer complete months → use those available and flag `basisMonths`; none → no estimate (`null`).
  - **Finding (T019)**: spreading the 3-month per-day average over the remaining days only, with a 3-month range, held the actual month end in 1 of 6 demo months: spending is uneven within a month and single months vary more than three months show. The rule above holds it in 4 of 6 (SC-004).
  - Day-by-day course: balance today, then each expected booking on its date and the variable estimate spread evenly; lowest point = minimum of that course.
  - Year view: completed periods actual, current period as above, remaining periods: regular income + fixed costs + variable average.
- **Rationale**: FR-015–FR-019; explainable numbers (spec assumption).

## R8 – Reminders

- **Decision**: computed on read: a contract is "due" when today ≥ kündbar-bis − lead days and today ≤ kündbar-bis, unless `reminderDismissedFor` equals that kündbar-bis date or the contract is cancelled. `GET /api/contracts/reminders` feeds a banner on Übersicht (next to the review banner) and the Verträge view.
- **Rationale**: in-app only (spec assumption); dismissing one date does not hide the next term's reminder.

## R9 – Budget merge

- **Decision**: `pages/budget/index.vue` becomes "Kategorien & Budgets": existing content plus the "Budget vs. Ausgaben" card (from `budgets.vue`, shown when budgets exist) and a merged list: `CategoryList` rows get budget, progress and "＋ Budget festlegen" (opening `BudgetFormModal`). `pages/budget/budgets.vue` becomes a redirect page (`navigateTo({ path: '/budget', query }, { replace: true })`); `budget.vue` navigation drops "Budgets"; `BudgetsCard` links to `/budget`. Budget API unchanged.
- **Rationale**: FR-022 with minimal API change; old links keep the period (query).

## R10 – Investments › Buchungen in one card

- **Decision**: move the filter popover into the `TransactionsTable` card header via a slot; on `md` and up the card gets `max-h-[calc(100dvh-<header offset>)]` with a flex column, the table area `overflow-auto` with a sticky `thead`; below `md` the card grows with the page.
- **Rationale**: FR-023; the existing `BookingsTable` already uses sticky headers.

## R11 – Checkbox hover

- **Decision**: in `app.config.ts` set `ui.checkbox.slots`: `root` gets `rounded-md px-1 -mx-1 transition-colors [@media(hover:hover)]:hover:bg-(--app-card-hover)` and `base` gets `[@media(hover:hover)]:group-hover:ring-2 ring-primary/25` (root as `group`). Places with custom checkbox rows (BookingsTable selection, CategoryWindow) get the same classes where the row is the label.
- **Rationale**: one theme change reaches every `UCheckbox`; `hover:hover` avoids sticky highlight on touch (FR-024).

## R12 – Navigation and filter

- **Decision**: new section page `pages/analysis.vue` (SectionNav like `investments.vue`) with child pages `analysis/index.vue`, `flow.vue`, `forecast.vue`, `contracts.vue`, `counterparties.vue`, `interest.vue`; top-nav entry in `layouts/default.vue` after Übersicht (`i18n nav.analysis = "Analyse"`). The account filter reuses `AccountFilter` with an `allowedTypes` prop limited to R1 types; selection lives in `?accounts=`, range in `?range=6m|1y|3y|max` (default `1y`), both kept by the side navigation.
- **Rationale**: same pattern and URL handling as Investments (FR-002, FR-003).

## R13 – API layout

- **Decision**: new Nest module `account-analysis` (`/api/account-analysis/overview|flow|forecast|counterparties|interest`) and module `contracts` (`/api/contracts`, `/api/contracts/suggestions`, `/api/contracts/reminders`, `/api/expected-amounts`). Owner setting `forecastLowerLimitCents` (nullable) is a new key of the 014 key/value settings. All DTOs as zod schemas in `packages/shared/src/schemas/account-analysis.ts` and `contracts.ts`.
- **Rationale**: one module per domain (coding standards); contracts are their own domain with writes.

## R14 – Counterparty grouping and interest/fees

- **Decision**: group by normalized counterparty (R4's `normalizeCounterparty`), display the most recent original spelling. Transfers/depot bookings are excluded via `relevant()`.
- **Finding**: the default tree has "Bank und Kredit › Kontoführung" (with a rule) but no category for interest earned or overdraft interest.
- **Decision**: add, for new and existing installs (migration inserts only when missing), the subcategories "Einnahmen › Zinsen" and "Bank und Kredit › Kreditzinsen", plus default rules (`habenzins`, `zinsgutschrift` → Zinsen; `sollzins`, `dispozins`, `überziehungszins` → Kreditzinsen). Zinsen & Gebühren reads these three subcategories by name within their main category; the view names them, and its empty state explains them.
- **Rationale**: FR-021 needs a stable source; additive categories do not change existing bookings (rules only apply to new or re-run categorization).
- **Alternatives**: let the owner pick categories in a setting (more UI for a small view).
