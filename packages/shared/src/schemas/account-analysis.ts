import { z } from 'zod'
import { ACCOUNT_TYPES } from '../enums.js'
import { accountsParam, cents, isoDate, nullableRate } from './common.js'

/** Ranges of the Analyse tab (018 FR-003). */
export const ANALYSIS_RANGES = ['6m', '1y', '3y', 'max'] as const
export type AnalysisRange = (typeof ANALYSIS_RANGES)[number]

const analysisQueryShape = z.object({
  accounts: accountsParam,
  range: z.enum(ANALYSIS_RANGES).default('1y'),
  /** Period mode (019 R1): both set replace `range` for overview and counterparties. */
  from: isoDate.optional(),
  to: isoDate.optional(),
})

/**
 * Common query of `/api/account-analysis/*`: bank accounts (others ignored), range and an
 * optional period `from`–`to` (019). Only one bound, or `from` after `to`, is rejected.
 */
export const analysisQuery = analysisQueryShape.superRefine((q, ctx) => {
  if (Boolean(q.from) !== Boolean(q.to)) {
    ctx.addIssue({ code: 'custom', message: '`from` and `to` belong together', path: ['from'] })
  } else if (q.from && q.to && q.from > q.to) {
    ctx.addIssue({ code: 'custom', message: '`from` must not be after `to`', path: ['from'] })
  }
})
export type AnalysisQuery = z.infer<typeof analysisQuery>

/** `GET /api/account-analysis/overview` (018 US1). */
export const analysisOverview = z.object({
  accounts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.enum(ACCOUNT_TYPES),
      balanceCents: cents,
    }),
  ),
  totalCents: cents,
  /** Change of the total balance over the range. */
  changeCents: cents,
  avgIncomeCents: cents,
  avgConsumptionCents: cents,
  savingsRate: nullableRate,
  /** Balance ÷ Ø monthly consumption, one decimal. */
  reserveMonths: nullableRate,
  /** Expected balance at the end of the current month (Prognose, 018 US4); null = not yet. */
  expectedMonthEndCents: cents.nullable(),
  /** Sums of the selected period (019 R3); null in range mode. */
  period: z
    .object({
      from: isoDate,
      to: isoDate,
      incomeCents: cents,
      consumptionCents: cents,
      savedCents: cents,
      saldoCents: cents,
      savingsRate: nullableRate,
      /** Budget months of the period (1, 3, 12; custom: started months). */
      months: z.number().int().min(1),
      avgIncomeCents: cents,
      avgConsumptionCents: cents,
    })
    .nullable(),
  history: z.array(
    z.object({ date: isoDate, totalCents: cents, byAccount: z.record(z.string(), cents) }),
  ),
})
export type AnalysisOverview = z.infer<typeof analysisOverview>

/** One month of `GET /api/account-analysis/flow` (018 US2). */
export const flowMonth = z.object({
  label: z.string(),
  from: isoDate,
  to: isoDate,
  incomeCents: cents,
  consumptionCents: cents,
  savedCents: cents,
  saldoCents: cents,
  savingsRate: nullableRate,
  /** Change against the same month a year earlier; null without a base. */
  incomeChange: nullableRate,
  consumptionChange: nullableRate,
  isCurrent: z.boolean(),
})
export type FlowMonth = z.infer<typeof flowMonth>

export const analysisFlow = z.object({ months: z.array(flowMonth) })
export type AnalysisFlow = z.infer<typeof analysisFlow>

export const forecastQuery = analysisQueryShape.pick({ accounts: true }).extend({
  scope: z.enum(['month', 'year']).default('month'),
  /** Start of the period to forecast: the current one (default) or the next one (019 R5). */
  from: isoDate.optional(),
})
export type ForecastQuery = z.infer<typeof forecastQuery>

const triple = z.object({ actual: cents, expected: cents, total: cents })

/** `GET /api/account-analysis/forecast` (018 US4, R7). */
export const analysisForecast = z.object({
  scope: z.enum(['month', 'year']),
  /** `current` = period contains today; `next` = projection of the following period (019 R5). */
  mode: z.enum(['current', 'next']),
  from: isoDate,
  to: isoDate,
  label: z.string(),
  today: isoDate,
  rows: z.array(
    z.object({
      /** `income:<name>`, `contract:<id>`, `expected:<id>`, `fixed`, `variable` or `saving`. */
      key: z.string(),
      label: z.string(),
      kind: z.enum(['income', 'fixed', 'variable', 'saving']),
      actualCents: cents,
      expectedCents: cents,
      totalCents: cents,
      expectedDate: isoDate.nullable(),
    }),
  ),
  incomeCents: triple,
  expenseCents: triple,
  surplusCents: triple,
  savingCents: triple,
  balanceTodayCents: cents,
  expectedBalanceCents: cents,
  rangeCents: z.object({ low: cents, high: cents }).nullable(),
  lowest: z.object({ date: isoDate, balanceCents: cents }),
  course: z.array(
    z.object({
      date: isoDate,
      balanceCents: cents,
      lowCents: cents,
      highCents: cents,
      actual: z.boolean(),
    }),
  ),
  basisMonths: z.number().int().min(0).max(3),
  belowLimit: z.boolean(),
  limitCents: cents.nullable(),
  missing: z.array(z.enum(['variable', 'income'])),
})
export type AnalysisForecast = z.infer<typeof analysisForecast>

/** `GET /api/account-analysis/forecast/review` query (019 R4). */
export const analysisReviewQuery = analysisQueryShape.pick({ accounts: true }).extend({
  scope: z.enum(['month', 'year']).default('month'),
  from: isoDate,
})
export type AnalysisReviewQuery = z.infer<typeof analysisReviewQuery>

/** One month of a year review (019 data-model.md). */
export const reviewMonth = z.object({
  label: z.string(),
  from: isoDate,
  to: isoDate,
  expectedSurplusCents: cents.nullable(),
  actualSurplusCents: cents,
  expectedBalanceCents: cents.nullable(),
  actualBalanceCents: cents,
  inRange: z.boolean().nullable(),
})
export type ReviewMonth = z.infer<typeof reviewMonth>

/** Past period: actual result next to the forecast "as of day 5" (019 R4). */
export const analysisReview = z.object({
  scope: z.enum(['month', 'year']),
  from: isoDate,
  to: isoDate,
  label: z.string(),
  actual: analysisForecast,
  asOf: analysisForecast.nullable(),
  asOfDate: isoDate.nullable(),
  inRange: z.boolean().nullable(),
  reason: z.enum(['no-data']).nullable(),
  months: z.array(reviewMonth),
})
export type AnalysisReview = z.infer<typeof analysisReview>

const counterpartyRow = z.object({
  key: z.string(),
  name: z.string(),
  count: z.number().int(),
  sumCents: cents,
  averageCents: cents,
})

/** `GET /api/account-analysis/counterparties` (018 US6). */
export const analysisCounterparties = z.object({
  from: isoDate,
  to: isoDate,
  payees: z.array(counterpartyRow),
  payers: z.array(counterpartyRow),
})
export type AnalysisCounterparties = z.infer<typeof analysisCounterparties>

const namedCategory = z.object({ id: z.string(), name: z.string() }).nullable()

/** `GET /api/account-analysis/interest` (018 US7). */
export const analysisInterest = z.object({
  categories: z.object({
    interest: namedCategory,
    fees: namedCategory,
    creditInterest: namedCategory,
  }),
  years: z.array(
    z.object({
      year: z.number().int(),
      interestCents: cents,
      feesCents: cents,
      creditInterestCents: cents,
      netCents: cents,
    }),
  ),
  feeAccounts: z.array(z.object({ id: z.string(), name: z.string(), feesCents: cents })),
})
export type AnalysisInterest = z.infer<typeof analysisInterest>
