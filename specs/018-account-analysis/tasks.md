# Tasks: Analyse for the Bank Accounts (018)

**Input**: Design documents from `specs/018-account-analysis/`

**Prerequisites**: plan.md, spec.md, research.md (R1–R14), data-model.md, contracts/api.md, contracts/ui.md, quickstart.md, concept.html

**Tests**: included (Constitution IV). One commit per task; every task is a working increment with its own tests. Gates per commit: lint, format check, typecheck, shared/API/web unit tests, leak guard. Local dev server (web 3100 / API 3101) only; no deployment tasks (release follows the 015 runbook after the merge). No new dependencies. Demo or synthetic data only in tests and fixtures.

## Phase 1: Foundational (blocking)

- [X] T001 Migration and schema (data-model.md): `apps/api/src/database/migrations/0016_contracts.sql` (+ drizzle meta snapshot) and `apps/api/src/database/schema.ts` with tables `contract` (`name` 1–80 chars; `counterparty` 1–200; `area` in `housing|telecom|streaming|leisure|education|mobility|energy|loans|other`; `amount_cents` > 0; `direction` `out` (default) or `in`; `interval` in `PREMIUM_INTERVALS`; `account_id` nullable FK; `start_date` not null; `minimum_term_months` nullable 1–120; `notice_months` not null default 0, 0–24; `renewal` `monthly` (default) or `extend`; `renewal_months` 1–60, required when `renewal = extend`; `contract_number` ≤ 60; `note` ≤ 2000; `reminder_days` not null default 14, 0–90; `reminder_dismissed_for`, `cancelled_at`, `end_date` (required when cancelled), `created_at`), `contract_payment_link` (PK `contract_id`+`transaction_id`, both FK on delete cascade, `mode` `linked|unlinked`), `contract_suggestion_dismissal` (`key` PK, `dismissed_at`), `expected_amount` (`label` 1–80, `amount_cents` > 0, `direction` `in|out`, `date`, `account_id` nullable FK, `created_at`); `CONTRACT_AREAS` in `packages/shared/src/enums.ts`; the migration inserts the subcategories "Einnahmen › Zinsen" and "Bank und Kredit › Kreditzinsen" only when missing, `apps/api/src/database/seed.ts` has them for new installs, `apps/api/src/domain/default-rules.ts` gets the rules (`habenzins`, `zinsgutschrift` → Zinsen; `sollzins`, `dispozins`, `überziehungszins` → Kreditzinsen) (R14); settings key `forecastLowerLimitCents` (integer ≥ 0 or null, default null) in `packages/shared/src/schemas/settings.ts` and the settings allowlist; tests: migration on an empty and on a seeded database (categories not duplicated), check constraints reject invalid rows, settings PATCH accepts and rejects values.
- [X] T002 [P] Generalized recurring detector (R4): `apps/api/src/domain/recurring.ts` with `normalizeCounterparty` (moved), interval bands (monthly 23–38 days, quarterly 80–100, semiannual 170–195, annual 350–380), `detectRecurring(bookings, { minCount, direction })` returning series `{ key, counterparty, direction, interval, amountCents, count, firstDate, lastDate, usualDay }` (amounts within ±10 % of the last one); `apps/api/src/domain/insurance-suggestions.ts` becomes a wrapper with `minCount: 2` and keeps its exports; existing insurance suggestion tests stay green; new unit tests `apps/api/test/unit/recurring.spec.ts` (both directions, each interval, gaps out of band, amount drift > 10 %, minCount 3, month-end dates).
- [X] T003 [P] Analysis domain core (R1, R2): `apps/api/src/domain/account-analysis.ts` with `BANK_ACCOUNT_TYPES = ['checking','savings','credit_card','cash']`, `monthRows(txs, categories, periods)` built on `relevant()`/`totals()` from `domain/cashflow.ts` returning `incomeCents`, `consumptionCents` (expense − saved), `savedCents`, `saldoCents` (income − expense), `savingsRate` ((income − consumption) ÷ income via `ratio()` 6 places, null when income 0) and prior-year changes, and `kpis(rows, balances)` (Ø income, Ø consumption over months the selection existed, savings rate, reserve months = balance ÷ Ø consumption, one decimal, null when Ø consumption 0); unit tests `apps/api/test/unit/account-analysis.spec.ts`: transfers between two selected accounts and to an unselected one are neither income nor expense, a depot saving counts as saved and not as consumption, month sums equal the raw booking sums (SC-002), start day 25.

## Phase 2: User Story 1 – Analyse tab with Überblick (P1) 🎯 MVP

**Goal**: new tab with side navigation, account filter, range and the Überblick.

**Independent test**: quickstart Q1–Q3.

- [X] T004 [US1] API overview: schemas in `packages/shared/src/schemas/account-analysis.ts` (common query `accounts`, `range` `6m|1y|3y|max` default `1y`; overview DTO per contracts/api.md, `expectedMonthEndCents` null until T019); module `apps/api/src/modules/account-analysis/` (module, controller, service) registered in `app.module.ts`; `GET /api/account-analysis/overview` uses `OverviewService.dailyTotals` per selected bank account and summed (R3), ignores non-bank account ids; e2e `apps/api/test/e2e/account-analysis-overview.e2e-spec.ts` (shape, filter, range, 400 on bad range, depot ids ignored).
- [X] T005 [US1] Web section: top-nav entry "Analyse" after Übersicht in `apps/web/app/layouts/default.vue` (`data-testid="nav-analysis"`, key `nav.analysis`); `apps/web/app/pages/analysis.vue` with `SectionNav` (final order Überblick, Geldfluss, Prognose, Verträge, Gegenparteien, Zinsen & Gebühren; dropdown below `md`; keeps `accounts` and `range`); composable `apps/web/app/composables/useAnalysisQuery.ts` (accounts + range in the address); `AnalysisToolbar.vue` in `apps/web/app/components/account-analysis/` with `AccountFilter` (new prop `allowedTypes`) and the range buttons (`analysis-accounts`, `analysis-range-*`); the navigation lists only views that exist (later stories add their items); empty state without bank accounts (US1 scenario 7); German keys `accountAnalysis.*`; component tests `apps/web/tests/analysis-nav.spec.ts` (nav items, address kept, allowedTypes hides depots).
- [X] T006 [US1] Überblick page `apps/web/app/pages/analysis/index.vue` with `AnalysisKpis.vue` (tiles `kpi-*` per contracts/ui.md; `kpi-month-end` shows "–" until T020), `AccountBalanceChart.vue` (one line per account + total, crosshair tooltip, `balance-chart`), `AccountSplitCard.vue` (bars per account, click sets the filter, `account-split-<id>`); component tests `apps/web/tests/analysis-overview.spec.ts` (values, tooltip text, click sets filter, empty state).
- [X] T007 [US1] Playwright `e2e/us018-overview.spec.ts`: Q1 (navigation order on desktop and 360 px), Q2 (tiles, chart, no depot in filter), Q3 (filter Tagesgeld changes figures; filter and range kept when switching to another existing view and after reload).

## Phase 3: User Story 2 – Geldfluss over months (P1)

**Goal**: monthly income, consumption, saved and saldo with prior-year comparison and drill-down.

**Independent test**: quickstart Q4, Q5.

- [X] T008 [US2] API `GET /api/account-analysis/flow` (months oldest first, budget month start, `isCurrent`) in the account-analysis module and schema; e2e `apps/api/test/e2e/account-analysis-flow.e2e-spec.ts` (sums equal `GET /api/transactions` sums for a month with transfer and depot saving: 0 cent difference, SC-002).
- [X] T009 [US2] Page `apps/web/app/pages/analysis/flow.vue` with `FlowChart.vue` (income/consumption bars, saldo line, savings-rate line, `flow-chart`) and `FlowTable.vue` (newest first, "gespart" column, prior-year change or "–", `flow-row-<from>`); bar or row click navigates to `/transactions?from&to&accounts`; nav item added; component tests `apps/web/tests/analysis-flow.spec.ts`.
- [X] T010 [US2] Playwright `e2e/us018-flow.spec.ts`: Q4 (12 months, one month cross-checked with Übersicht › Transaktionen, transfer neutral, saving as "gespart"), Q5 (drill-down address and list).

## Phase 4: User Story 3 – Verträge (P2)

**Goal**: contracts like Finanzguru with suggestions, links, price change, reminders and insurance shown read-only.

**Independent test**: quickstart Q6–Q9.

- [X] T011 [P] [US3] Shared contract dates (R5): `packages/shared/src/contract-dates.ts` with `monthlyEquivalentCents(amount, interval)` (half-even), `nextPaymentDate(contract, lastPaymentDate, today)` (month-end clamp), `cancellableBy(contract, today)` (no minimum term; minimum term with notice; after the term `monthly` or `extend` k months; notice 0 = end date); export from `packages/shared/src/index.ts`; unit tests `packages/shared/test/contract-dates.spec.ts` covering minimum terms 1, 12, 24 and notice 0, 1, 3 months (SC-003), renewals, leap years and 31st start dates.
- [X] T012 [US3] Contracts API CRUD: schemas `packages/shared/src/schemas/contracts.ts` (ContractInput with the data-model rules, ContractRow, summary); module `apps/api/src/modules/contracts/` with `GET /api/contracts?status`, `GET /api/contracts/summary`, `POST`, `PATCH`, `POST /:id/cancel` (`endDate` required), `DELETE`; insurance contracts merged as rows `source: 'insurance'` (area `insurance`, monthly equivalent of the premium, read-only: write calls on their ids → 404) (FR-013); summary = active contracts + insurance (SC-005), income share from the Ø monthly income of the last 12 months; e2e `apps/api/test/e2e/contracts.e2e-spec.ts` (validation per field, cancel moves to cancelled after end date, insurance read-only, summary sum).
- [X] T013 [US3] Links, price change and reminders (R6, R8): `apps/api/src/domain/contract-links.ts` (auto match: normalized counterparty, account when set, direction, amount ±10 %, date ≥ start − 7 days; overrides `linked`/`unlinked`; latest price change; reminder due between kündbar-bis − `reminder_days` and kündbar-bis unless dismissed for that date or cancelled); endpoints `GET /api/contracts/:id` (with payments), `POST /api/contracts/:id/links`, `DELETE /api/contracts/:id/links/:transactionId`, `GET /api/contracts/reminders`, `POST /api/contracts/:id/reminder/dismiss`; ContractRow gets `nextPaymentDate`, `cancellableBy`, `priceChange`; unit tests `apps/api/test/unit/contract-links.spec.ts`; e2e cases in `contracts.e2e-spec.ts`.
- [ ] T014 [US3] Suggestions: `GET /api/contracts/suggestions` from `detectRecurring(minCount 3, both directions)` over bank-account bookings, minus counterparties of contracts, insurance providers and dismissed keys (`<counterparty>|<direction>|<interval>`), with an area guess by category/name; `POST /api/contracts/suggestions/:key/dismiss`; e2e cases (suggestion appears after 3 bookings, not for insurance, gone after taking over or dismissing, stays dismissed after an amount change).
- [ ] T015 [US3] Web Verträge list: page `apps/web/app/pages/analysis/contracts.vue` with tabs Aktiv/Gekündigt/Vorschläge (`?tab=`), `ContractsSummary.vue` (monthly, yearly, income share, cancellable within 60 days), `ContractAreas.vue`, `ContractList.vue` (rows `contract-row-<id>`, badge "aus Versicherung" linking to `/insurance`, "teurer"/"günstiger"), `ContractFormModal.vue` (all fields, live "kündbar bis" preview from `contract-dates.ts`), nav item; German keys `contracts.*` incl. area names; component tests `apps/web/tests/contracts-list.spec.ts` and `contract-form.spec.ts` (validation messages, preview, insurance row has no actions).
- [ ] T016 [US3] Web detail, suggestions and reminders: `ContractDetail.vue` slideover (`/analysis/contracts/:id`; payments with link/unlink, "Als gekündigt markieren" with end date, edit, delete with confirm), `ContractSuggestions.vue` ("Als Vertrag anlegen" prefills the form, "Ignorieren"), `ContractReminderBanner.vue` on Übersicht (`apps/web/app/pages/index.vue`, next to the review banner) and in Verträge (dismiss per contract); component tests `apps/web/tests/contract-detail.spec.ts`, `contract-reminders.spec.ts`.
- [ ] T017 [US3] Demo data and Playwright: demo contracts, a subscription series to suggest and an insurance in `apps/api/src/database/demo.ts` (synthetic names and amounts only); `e2e/us018-contracts.spec.ts`: Q6 (take over suggestion), Q7 (manual contract, end 31.01.2027, kündbar bis 31.12.2026, reminder banner and dismiss), Q8 (insurance row read-only, in totals), Q9 (unlink payment, cancel with past end date); created data deleted afterwards so other e2e totals stay unchanged.

## Phase 5: User Story 4 – Prognose and Einnahmen-Überschuss-Rechnung (P2)

**Goal**: expected month and year result, expected balance with range and lowest point, owner-entered expected amounts.

**Independent test**: quickstart Q10–Q12. Needs US3 (contracts) for expected fixed costs.

- [ ] T018 [US4] Forecast domain (R7): `apps/api/src/domain/forecast.ts` (`forecastPeriod` and `forecastYear`: actual split into income per source, fixed (linked to contracts/insurance), variable and saving; expected regular income from incoming series and `in` contracts on their usual day; expected fixed costs from next payment dates; expected savings; variable = per-day average of the last 3 complete periods × remaining days, range from the lowest and highest per-day value, `basisMonths`, `null` without any complete period; day-by-day course, lowest point, `belowLimit`; expected amounts active until matched (same direction, ±10 %, ±7 days, account) or 7 days after their date); unit tests `apps/api/test/unit/forecast.spec.ts` incl. day 1 of a month, missing income, fewer than 3 months, year view, and SC-004 (on the demo data the actual month-end balance lies within the range computed on day 5 in at least 4 of the last 6 completed months).
- [ ] T019 [US4] API: `GET /api/account-analysis/forecast?scope=month|year` per contracts/api.md; expected amounts CRUD `GET|POST /api/expected-amounts`, `PATCH|DELETE /api/expected-amounts/:id` (`label` 1–80, `amount_cents` > 0, `direction` `in|out`, `date`, `account_id` nullable) in the contracts module; overview `expectedMonthEndCents` filled from the month forecast; e2e `apps/api/test/e2e/forecast.e2e-spec.ts` (shape, scopes, expected amount appears and expires, limit from settings).
- [ ] T020 [US4] Web Prognose: page `apps/web/app/pages/analysis/forecast.vue` with scope switch (`forecast-scope`), `ForecastTable.vue` (Ist bis heute / noch erwartet / Monat, savings line below the surplus), `ForecastChart.vue` (actual line, dashed expected course, range band, lowest point, "heute" marker), tiles (`forecast-balance`, `forecast-range`, `forecast-lowest`), `forecast-missing` text, `forecast-limit-warning`, lower-limit input (settings), `ExpectedAmountModal.vue` (`expected-add`) and list with edit/delete; label "Schätzung"; Überblick tile `kpi-month-end` now filled; nav item; component tests `apps/web/tests/analysis-forecast.spec.ts`.
- [ ] T021 [US4] Playwright `e2e/us018-forecast.spec.ts`: Q10 (table, balance, range, lowest point), Q11 (expected income on the 24th, lower limit warning; cleanup restores settings and deletes the amount), Q12 (year view).

## Phase 6: User Story 5 – Kategorien & Budgets in one view (P2)

**Goal**: one category list with budgets; Sankey stays; old Budgets address redirects.

**Independent test**: quickstart Q13.

- [ ] T022 [US5] Budget merge (R9): `apps/web/app/pages/budget/index.vue` gets the "Budget vs. Ausgaben" card (from `budgets.vue`, shown when budgets exist) and a merged list – `apps/web/app/components/budget/CategoryList.vue` rows show expenses, budget, progress (`budget-progress-<id>`, marked when exceeded), edit/delete, and "＋ Budget festlegen" (`budget-set-<id>`) opening `BudgetFormModal`; `apps/web/app/pages/budget.vue` navigation: "Kategorien & Budgets" (`budget.nav.analysis` renamed) and "Sankey"; `apps/web/app/pages/budget/budgets.vue` redirects to `/budget` with the same query (replace); `apps/web/app/components/dashboard/BudgetsCard.vue` links to `/budget`; component tests updated/added in `apps/web/tests/` (list rows, set budget, redirect); existing budget e2e updated; Playwright `e2e/us018-budget-merge.spec.ts` (Q13, every existing budget shown with the same amount, SC-006).

## Phase 7: User Story 6 – Gegenparteien (P3)

**Goal**: top payees and payers with drill-down.

**Independent test**: quickstart Q14.

- [ ] T023 [US6] API `GET /api/account-analysis/counterparties` (R14: normalized key, latest spelling, count, sum, half-even average; transfers and depot bookings excluded; sorted by absolute sum) with domain function and unit tests in `apps/api/test/unit/account-analysis.spec.ts`, e2e `apps/api/test/e2e/account-analysis-counterparties.e2e-spec.ts`.
- [ ] T024 [US6] Page `apps/web/app/pages/analysis/counterparties.vue` with `CounterpartyList.vue` (payees, payers, first 10 + `parties-more`, row click → `/transactions?from&to&accounts&q`), nav item; component test `apps/web/tests/analysis-counterparties.spec.ts`; Playwright `e2e/us018-counterparties.spec.ts` (Q14).

## Phase 8: User Story 7 – Zinsen & Gebühren (P3)

**Goal**: interest, fees and credit interest per year.

**Independent test**: quickstart Q15.

- [ ] T025 [US7] API `GET /api/account-analysis/interest` (categories "Einnahmen › Zinsen", "Bank und Kredit › Kontoführung", "Bank und Kredit › Kreditzinsen" found by name within their main category; per year sums and net; accounts with fees in the last 12 months) with unit tests and e2e `apps/api/test/e2e/account-analysis-interest.e2e-spec.ts` (missing categories → `null` entries, empty years).
- [ ] T026 [US7] Page `apps/web/app/pages/analysis/interest.vue` (`interest-table`, `fee-accounts`, `interest-empty` naming the categories), nav item; component test; Playwright `e2e/us018-interest.spec.ts` (Q15, demo bookings with interest and fees).

## Phase 9: User Story 8 – Investments › Buchungen in one card (P3)

**Goal**: filter in the card header; card fits the screen; table scrolls inside.

**Independent test**: quickstart Q16.

- [ ] T027 [US8] Move the filter popover from `apps/web/app/pages/investments/transactions.vue` into the header of `apps/web/app/components/investments/TransactionsTable.vue` (slot), card height limited to the viewport on `md`+ with the table area scrolling and a sticky header row, page switcher inside the card (R10); below `md` the card grows with the page; component test update; Playwright case in `e2e/us018-investment-bookings.spec.ts` (Q16 at 1280 × 800: page switcher visible without page scroll, header sticky after scrolling the table; 360 px no overflow) and existing investments e2e green.

## Phase 10: User Story 9 – Hover on checkboxes (P3)

**Goal**: light hover highlight on every labelled checkbox.

**Independent test**: quickstart Q17.

- [ ] T028 [US9] `apps/web/app/app.config.ts` `ui.checkbox.slots` (root as `group` with rounded padding and `[@media(hover:hover)]:hover:bg-(--app-card-hover)`, box `[@media(hover:hover)]:group-hover:ring-2 ring-primary/25`, focus ring unchanged) (R11); custom checkbox rows in `BookingsTable.vue` selection and `CategoryWindow.vue` get the same classes; component test `apps/web/tests/checkbox-hover.spec.ts` (classes present on AccountFilter, ColumnsPanel, CustomizeModal, BookingsTable, CategoryWindow); Playwright case in `e2e/us018-checkbox-hover.spec.ts` (hover changes the row background in light and dark).

## Phase 11: Polish

- [ ] T029 Layout and performance: add all new views (`/analysis`, `/analysis/flow`, `/analysis/forecast`, `/analysis/contracts`, `/analysis/counterparties`, `/analysis/interest`) and `/budget` to `e2e/layout-guard.spec.ts` (360 px, light/dark, no sideways page overflow); check every `/api/account-analysis/*` and `/api/contracts*` response under 500 ms with the perf seed (`apps/api/src/database/perf-seed.ts`), fix slow queries if needed.
- [ ] T030 Quickstart run Q1–Q18 on the dev server incl. 360 px light/dark; results in the status table of `specs/018-account-analysis/quickstart.md`; spec status "Implemented" in `specs/018-account-analysis/spec.md`.

## Dependencies

- T001 → everything with storage (T012–T021, T025 categories).
- T002 → T014, T018 (regular income).
- T003 → T004, T008, T018, T023.
- US1: T004 → T005 → T006 → T007. US1 first (section and navigation used by US2–US4, US6, US7).
- US2: T008 → T009 → T010; needs T005.
- US3: T011 ∥ T012 → T013 → T014 → T015 → T016 → T017; needs T005 for the page.
- US4: T018 → T019 → T020 → T021; needs US3 (T013) and T006 (tile).
- US5 (T022), US8 (T027), US9 (T028): independent of the Analyse tab; can run any time after T001's gates.
- US6: T023 → T024; US7: T025 → T026; both need T005.
- T029, T030 last.

## Parallel Opportunities

- T002 and T003 after T001 (different files).
- T011 (shared) in parallel with T012.
- US5, US8 and US9 touch separate files from the Analyse work and could be done in any order; commits stay one per task on one branch.

## Implementation Strategy

1. Foundation T001–T003.
2. MVP: US1 (Analyse tab with Überblick) – usable on its own.
3. US2 Geldfluss (P1), then US3 Verträge and US4 Prognose (P2, in this order), US5 Budget merge (P2).
4. P3 stories US6–US9.
5. Polish T029–T030; release later through the 015 runbook.
