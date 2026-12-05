# UI Contracts: 018

German texts only via `i18n/locales/de.json` (`nav.analysis`, `accountAnalysis.*`, `contracts.*`, `forecast.*`). Every view works at 360 px without page overflow and in light/dark mode; amounts use `<Money>` so the hide-amounts setting applies.

## Addresses

| Address | View |
|---|---|
| `/analysis` | Überblick |
| `/analysis/flow` | Geldfluss |
| `/analysis/forecast?scope=month|year` | Prognose |
| `/analysis/contracts?tab=active|cancelled|suggestions` | Verträge (`?contract=<id>` opens the detail slideover; reminders link there) |
| `/analysis/counterparties` | Gegenparteien |
| `/analysis/interest` | Zinsen & Gebühren |
| `/budget` | Kategorien & Budgets (was Analyse) |
| `/budget/budgets` | redirects to `/budget` with the same query; the budget period itself lives in shared state and stays |

All `/analysis/*` addresses accept `accounts` and `range`; the side navigation keeps both.

## Test ids

| Element | Test id |
|---|---|
| Top-nav tab | link "Analyse" in `main-tabs` |
| Section navigation | shared `SectionNav`: `section-nav`, items `section-nav-<view>`, dropdown `section-nav-menu` |
| Account filter / range | the global `account-filter` (bank accounts only on `/analysis/*`), `analysis-range` (options `analysis-range-6m|1y|3y|max`) |
| Überblick tiles | `kpi-total`, `kpi-change`, `kpi-income`, `kpi-consumption`, `kpi-savings-rate`, `kpi-reserve`, `kpi-month-end` |
| Balance chart / split | `balance-chart`, `account-split` (rows `account-split-<id>`) |
| Geldfluss chart / table | `flow-chart`, `flow-table` (rows `flow-row-<from>`) |
| Prognose | `forecast-scope`, `forecast-table` (rows `forecast-row-<key>`), `forecast-chart`, `forecast-balance`, `forecast-range`, `forecast-lowest`, `forecast-limit-warning`, `forecast-missing`, `expected-add`, `expected-row-<id>`, `forecast-limit-input` |
| Verträge | `contracts-tabs`, `contracts-summary`, `contracts-areas`, `contracts-list` (rows `contract-row-<id>`, insurance badge `contract-insurance-badge`), `contract-add`, `contract-form`, `contract-preview`, `contract-detail`, `contract-cancel`, `contract-cancel-date`, `contract-payments`, `contract-unlink-<transactionId>`, `suggestion-row-<key>`, `suggestion-accept`, `suggestion-dismiss` |
| Reminder banner | `contract-reminders` (dismiss `contract-reminder-dismiss-<id>`) |
| Gegenparteien | `payees`, `payers`, rows `party-row-<key>`, `parties-more` |
| Zinsen & Gebühren | `interest-table`, `fee-accounts`, `interest-empty` |
| Budget list | `category-row-<id>`, `budget-progress-<id>`, `budget-set-<id>`; budgets below the list: `budget-chart`, `budget-list`, `budget-empty` |
| Investments › Buchungen | `investment-transactions` (card), `tx-filter-button` (now inside the card header) |

## Behaviour notes

- Below `md` the side navigation is a select, like Investments.
- Selecting a Geldfluss bar or row, or a counterparty row, navigates to `/transactions?from=…&to=…&accounts=…` (and `q=<name>` for a counterparty).
- Contract and expected-amount forms are modals; the contract detail is a slideover with payments, link/unlink and "Als gekündigt markieren".
- Insurance rows in Verträge show the badge "aus Versicherung" and link to `/insurance`; they have no edit actions.
- The forecast is labelled "Schätzung"; `forecast-missing` explains a missing part (fewer than 3 months, no regular income).
- Checkbox hover: row background `--app-card-hover` and a `ring-primary/25` on the box, only on devices with hover.
