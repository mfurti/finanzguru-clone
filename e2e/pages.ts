/** Start of the next calendar month (019: Prognose shows it as a projection). */
const nextMonth = (() => {
  const now = new Date()
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  return next.toISOString().slice(0, 10)
})()

/** All top-level pages, shared by the layout guard and the hydration check. */
export const PAGES = [
  '/',
  '/accounts',
  '/transactions',
  '/analysis',
  '/analysis/flow',
  '/analysis/forecast',
  '/analysis/contracts',
  '/analysis/contracts?tab=suggestions',
  '/analysis/counterparties',
  '/analysis/interest',
  // 019: a selected period, the Geldfluss card, a past and the next Prognose period.
  '/analysis?from=2026-10-01&to=2026-10-31',
  '/analysis/flow?from=2026-10-01&to=2026-10-31',
  '/analysis/counterparties?from=2026-07-01&to=2026-09-30',
  '/analysis/forecast?from=2026-10-01',
  '/analysis/forecast?scope=year&from=2025-01-01',
  `/analysis/forecast?from=${nextMonth}`,
  '/budget',
  '/budget/sankey',
  '/investments',
  '/investments/transactions',
  '/investments/analysis',
  '/investments/dividends',
  '/investments/taxes',
  '/investments/watchlists',
  '/insurance',
  '/settings/sources',
  '/settings/categories',
  '/settings/inflation',
  '/settings/accounts',
  '/settings/data',
  '/settings/display',
  '/settings/finance',
  '/settings/security',
  '/settings/about',
]
