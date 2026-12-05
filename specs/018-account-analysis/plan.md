# Implementation Plan: Analyse for the Bank Accounts (018)

**Branch**: created with the issue (`gh issue develop`) | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md) | **Concept**: [concept.html](./concept.html)

**Input**: Feature specification from `specs/018-account-analysis/spec.md`

## Summary

A new main tab "Analyse" for the bank accounts (checking, savings, credit card, cash; R1) with six views behind a side navigation like Investments: Überblick, Geldfluss, Prognose, Verträge, Gegenparteien, Zinsen & Gebühren. All figures reuse the budget's cash-flow classification (`relevant()`/`totals()`), so months match the budget to the cent; Analyse shows consumption and saved separately (R2). The balance history reuses the overview's daily totals (R3). Verträge add contracts with term, notice and reminders; suggestions and regular incomes come from the insurance detector, generalized (R4–R6, R8). The Prognose is a pure, explainable calculation from actual bookings, contracts, regular income, owner-entered expected amounts and a 3-month variable average (R7). In Budget, Analyse and Budgets merge into "Kategorien & Budgets" (R9). Two polish items: Investments › Buchungen in one screen-high card (R10) and a hover highlight on all checkboxes (R11).

## Technical Context

**Language/Version**: TypeScript 5 strict; Nuxt 4 + Nuxt UI 4 (web), NestJS 11 + Drizzle (SQLite) (API), zod schemas and pure helpers in `packages/shared`.

**Primary Dependencies**: none new (charts with the existing Unovis components used by the account detail and cash-flow bars).

**Storage**: SQLite, one migration `0016_contracts.sql`: tables `contract`, `contract_payment_link`, `contract_suggestion_dismissal`, `expected_amount`; new owner setting `forecastLowerLimitCents` (key/value settings, no column); missing default subcategories "Einnahmen › Zinsen" and "Bank und Kredit › Kreditzinsen" with rules (R14). See [data-model.md](./data-model.md).

**Testing**: shared unit (contract dates for SC-003, recurring detection), API domain unit (analysis sums incl. transfers and depot savings for SC-002, forecast incl. range and missing data, linking and price change, reminders, counterparties, interest), API e2e per endpoint (validation, 404, writes), web component tests (views, filter, forms, budget list rows, checkbox hover classes), Playwright per user story incl. 360 px and the layout guard; SC-004 as a domain test on demo data.

**Target Platform**: browsers on phone, tablet, desktop; local dev server (web 3100 / API 3101).

**Performance Goals**: every Analyse view answers in under 500 ms with 5 years of bookings on the dev machine (perf seed).

**Constraints**: exact integer cents, half-even rounding for rates; no outbound requests; no private values in the repository or fixtures; demo data only in tests; existing budget numbers unchanged.

**Scale/Scope**: one owner; up to ~20 bank accounts, ~50,000 bookings, ~100 contracts.

## Coding Standards

Same as feature 005 (`specs/005-bank-sync-market-data/plan.md` › Coding Standards). Gates per task commit: lint, format check, typecheck, shared/API/web unit tests, leak guard. New components live in `apps/web/app/components/account-analysis/` and `components/contracts/` with unique names (the folder `components/analysis/` belongs to Investments).

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Exact Money | Integer cents everywhere; rates via `ratio()` half-even; forecast sums of integer cents, the per-day average rounded half-even once per day | Pass |
| II. Owner-Controlled, Local Data | Contracts and expected amounts stored locally; no outbound request; reminders in the app only | Pass |
| III. Public Repo Hygiene | Demo data and synthetic fixtures only; leak guard per commit | Pass |
| IV. Tested by Layer | Shared/domain unit, API e2e, component, Playwright per story | Pass |
| V. Local First, Deploy by Separate Plan | Local dev server only; release later via the 015 runbook; no deploy tasks | Pass |
| VI. German, Responsive, Honest UI | German texts; 360 px and light/dark; missing data shown as missing (FR-019, FR-026); forecast labelled as estimate | Pass |

Post-design re-check: Pass.

## Project Structure

### Documentation (this feature)

```text
specs/018-account-analysis/
├── concept.html     # approved concept (mock-ups)
├── spec.md
├── plan.md          # this file
├── research.md      # R1–R14
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── api.md
│   └── ui.md
└── tasks.md         # /speckit-tasks
```

### Source Code (repository root)

```text
packages/shared/src/
├── contract-dates.ts                        # kündbar bis, next payment, monthly equivalent (R5)
├── schemas/account-analysis.ts              # overview, flow, forecast, counterparties, interest DTOs
├── schemas/contracts.ts                     # contract, suggestion, reminder, expected amount DTOs
└── schemas/settings.ts                      # + forecastLowerLimitCents

apps/api/src/
├── database/migrations/0016_contracts.sql   # + meta snapshot
├── database/schema.ts                       # new tables, settings column
├── database/seed.ts, demo.ts                # Zinsen/Kreditzinsen, demo contracts and expected amount
├── domain/recurring.ts                      # generalized detector (R4); insurance-suggestions.ts wraps it
├── domain/account-analysis.ts               # month rows, KPIs, counterparties, interest (R2, R14)
├── domain/forecast.ts                       # Prognose (R7)
├── domain/contract-links.ts                 # linking, price change, reminders (R6, R8)
├── domain/default-rules.ts                  # interest rules (R14)
├── modules/account-analysis/                # controller + service (R13)
└── modules/contracts/                       # contracts, suggestions, reminders, expected amounts

apps/web/app/
├── layouts/default.vue                      # top-nav "Analyse"
├── pages/analysis.vue                       # SectionNav
├── pages/analysis/{index,flow,forecast,contracts,counterparties,interest}.vue
├── components/account-analysis/*            # KPI tiles, balance chart, flow chart + table, forecast table + chart, counterparties, interest, toolbar (filter + range)
├── components/contracts/*                   # list, areas, suggestions, form, detail, reminder banner, expected-amount form
├── composables/useAnalysisQuery.ts          # accounts + range in the address
├── components/common/AccountFilter.vue      # + allowedTypes
├── components/dashboard/ReviewBanner.vue    # + contract reminders (or sibling banner)
├── pages/budget.vue, budget/index.vue, budget/budgets.vue (redirect), components/budget/*   # merge (R9)
├── components/dashboard/BudgetsCard.vue     # links to /budget
├── pages/investments/transactions.vue, components/investments/TransactionsTable.vue      # one card (R10)
├── app.config.ts                            # checkbox hover (R11)
└── i18n/locales/de.json

apps/api/test/…, apps/web/tests/…, packages/shared/test/…
e2e/us018-*.spec.ts, e2e/layout-guard.spec.ts
```

**Structure Decision**: existing monorepo layout; two new API modules and one new web section, following the Investments section pattern.

## Complexity Tracking

No violations. The feature is large (9 stories); tasks are cut per story so each story is a working increment.
