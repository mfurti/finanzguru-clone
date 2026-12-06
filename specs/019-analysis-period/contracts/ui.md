# UI Contracts: 019

## Address

| View | Parameters |
|---|---|
| `/analysis`, `/analysis/flow`, `/analysis/counterparties` | `accounts`, `range`, and in period mode `from`+`to` (they win over `range`; Geldfluss keeps `range` as its chart range) |
| `/analysis/forecast` | `accounts`, `scope=month|year`, optional `from` (start of the shown period) |

The section navigation keeps `accounts`, `range`, `from`, `to`.

## Test ids

| Element | Test id |
|---|---|
| Period mode button in the toolbar | `analysis-period-mode` |
| Period bar | `analysis-period` with `analysis-period-prev`, `-next`, `-picker`, `-options`, `-label`, `-range`, `-current`, `-granularity` |
| Überblick period tiles | `kpi-income`, `kpi-consumption`, `kpi-saved`, `kpi-avg-income`, `kpi-avg-consumption` (averages only for quarter/year) |
| Geldfluss detail card | `flow-month-card`, link `flow-month-bookings`; selected row `flow-row-<from>` has `data-selected` |
| Prognose period bar | `forecast-period` with `forecast-period-prev`, `-next`, `-picker`, `-options`, `-label` |
| Prognose review | `forecast-review`, `forecast-review-inrange`, `forecast-review-nodata`, rows `review-row-<key>`, year months `review-month-<from>` |
| Prognose next month badge | `forecast-next` |

German texts in `i18n/locales/de.json` (`accountAnalysis.period.*`, `forecast.review.*`, `forecast.next`).
