import { z } from 'zod'
import {
  CONTRACT_AREAS,
  CONTRACT_RENEWALS,
  INSURANCE_TYPES,
  MONEY_DIRECTIONS,
  PREMIUM_INTERVALS,
} from '../enums.js'
import { cents, isoDate, nullableRate } from './common.js'

/** Fields of a contract (018 data-model); used for create and, merged with the stored row, for edits. */
export const contractInput = z
  .object({
    name: z.string().trim().min(1).max(80),
    counterparty: z.string().trim().min(1).max(200),
    area: z.enum(CONTRACT_AREAS),
    categoryId: z.string().nullable().optional(),
    amountCents: z.number().int().positive(),
    direction: z.enum(MONEY_DIRECTIONS).default('out'),
    interval: z.enum(PREMIUM_INTERVALS),
    accountId: z.string().nullable().optional(),
    startDate: isoDate,
    minimumTermMonths: z.number().int().min(1).max(120).nullable().optional(),
    noticeMonths: z.number().int().min(0).max(24).default(0),
    renewal: z.enum(CONTRACT_RENEWALS).default('monthly'),
    renewalMonths: z.number().int().min(1).max(60).nullable().optional(),
    contractNumber: z.string().trim().max(60).nullable().optional(),
    note: z.string().max(2000).nullable().optional(),
    reminderDays: z.number().int().min(0).max(90).default(14),
  })
  .refine((value) => (value.renewal === 'extend') === (value.renewalMonths != null), {
    message: 'Verlängerung um Monate nur bei „verlängert sich“ angeben',
    path: ['renewalMonths'],
  })
export type ContractInput = z.infer<typeof contractInput>
/** `PATCH /api/contracts/:id`: any subset; the merged contract must pass `contractInput`. */
export const contractPatch = z.record(z.string(), z.unknown())

export const contractCancel = z.object({ endDate: isoDate })
export type ContractCancel = z.infer<typeof contractCancel>

/** Area of a listed row: the contract areas plus insurance (018 FR-013). */
export const CONTRACT_ROW_AREAS = [...CONTRACT_AREAS, 'insurance'] as const
export type ContractRowArea = (typeof CONTRACT_ROW_AREAS)[number]

export const contractRow = z.object({
  id: z.string(),
  /** `insurance`: read-only row from Versicherung, `insuranceId` names it. */
  source: z.enum(['contract', 'insurance']),
  insuranceId: z.string().nullable(),
  insuranceType: z.enum(INSURANCE_TYPES).nullable(),
  name: z.string(),
  counterparty: z.string(),
  area: z.enum(CONTRACT_ROW_AREAS),
  categoryId: z.string().nullable(),
  amountCents: cents,
  direction: z.enum(MONEY_DIRECTIONS),
  interval: z.enum(PREMIUM_INTERVALS),
  accountId: z.string().nullable(),
  startDate: isoDate,
  minimumTermMonths: z.number().int().nullable(),
  noticeMonths: z.number().int(),
  renewal: z.enum(CONTRACT_RENEWALS),
  renewalMonths: z.number().int().nullable(),
  contractNumber: z.string().nullable(),
  note: z.string().nullable(),
  reminderDays: z.number().int(),
  cancelledAt: z.string().nullable(),
  endDate: isoDate.nullable(),
  status: z.enum(['active', 'cancelled']),
  monthlyCents: cents,
  nextPaymentDate: isoDate.nullable(),
  /** Next possible end and last day to cancel; null for insurance and cancelled contracts. */
  contractEnd: z.object({ endDate: isoDate, cancellableBy: isoDate }).nullable(),
  priceChange: z.object({ fromCents: cents, toCents: cents, date: isoDate }).nullable(),
})
export type ContractRow = z.infer<typeof contractRow>

export const contractsQuery = z.object({
  status: z.enum(['active', 'cancelled']).default('active'),
})

export const contractSummary = z.object({
  /** Active outgoing contracts and insurance premiums per month. */
  monthlyCents: cents,
  yearlyCents: cents,
  /** Monthly total ÷ Ø monthly income of the last 12 complete months. */
  incomeShare: nullableRate,
  /** Contracts whose last day to cancel is within the next 60 days. */
  cancellableSoon: z.number().int(),
  byArea: z.array(z.object({ area: z.enum(CONTRACT_ROW_AREAS), monthlyCents: cents })),
})
export type ContractSummary = z.infer<typeof contractSummary>

/** `GET /api/contracts/:id`: the row with its payments, newest first (018 R6). */
export const contractDetail = contractRow.extend({
  payments: z.array(
    z.object({
      transactionId: z.string(),
      date: isoDate,
      amountCents: cents,
      counterparty: z.string().nullable(),
      mode: z.enum(['auto', 'linked']),
    }),
  ),
})
export type ContractDetail = z.infer<typeof contractDetail>

export const contractLinkInput = z.object({
  transactionId: z.string().min(1),
  mode: z.enum(['linked', 'unlinked']),
})
export type ContractLinkInput = z.infer<typeof contractLinkInput>

/** Due reminder of a contract's last day to cancel (018 R8). */
export const contractReminder = z.object({
  contractId: z.string(),
  name: z.string(),
  endDate: isoDate,
  cancellableBy: isoDate,
})
export type ContractReminder = z.infer<typeof contractReminder>

/** Contract suggested from recurring bookings (018 R4, FR-011). */
export const contractSuggestion = z.object({
  /** `<normalized counterparty>|<direction>|<interval>`. */
  key: z.string(),
  counterparty: z.string(),
  direction: z.enum(MONEY_DIRECTIONS),
  interval: z.enum(PREMIUM_INTERVALS),
  amountCents: cents,
  count: z.number().int(),
  firstDate: isoDate,
  lastDate: isoDate,
  area: z.enum(CONTRACT_AREAS),
  categoryId: z.string().nullable(),
  accountId: z.string().nullable(),
})
export type ContractSuggestion = z.infer<typeof contractSuggestion>

/** One-off amount the owner expects (018 US4, FR-018). */
export const expectedAmountInput = z.object({
  label: z.string().trim().min(1).max(80),
  amountCents: z.number().int().positive(),
  direction: z.enum(MONEY_DIRECTIONS),
  date: isoDate,
  accountId: z.string().nullable().optional(),
})
export type ExpectedAmountInput = z.infer<typeof expectedAmountInput>
export const expectedAmountPatch = expectedAmountInput.partial()

export const expectedAmountDto = z.object({
  id: z.string(),
  label: z.string(),
  amountCents: cents,
  direction: z.enum(MONEY_DIRECTIONS),
  date: isoDate,
  accountId: z.string().nullable(),
})
export type ExpectedAmountDto = z.infer<typeof expectedAmountDto>
