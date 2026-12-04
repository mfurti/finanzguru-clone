import { z } from 'zod'
import { ACCOUNT_TYPES } from '../enums.js'
import { accountsParam, cents, isoDate, nullableRate } from './common.js'

/** Ranges of the Analyse tab (018 FR-003). */
export const ANALYSIS_RANGES = ['6m', '1y', '3y', 'max'] as const
export type AnalysisRange = (typeof ANALYSIS_RANGES)[number]

/** Common query of `/api/account-analysis/*`: bank accounts (others ignored) and range. */
export const analysisQuery = z.object({
  accounts: accountsParam,
  range: z.enum(ANALYSIS_RANGES).default('1y'),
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
