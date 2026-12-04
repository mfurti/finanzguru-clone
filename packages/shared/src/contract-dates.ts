/**
 * Dates and amounts of a contract (018 R5), shared by the API and the contract form preview.
 * All dates are `YYYY-MM-DD`, computed in UTC.
 */
import type { ContractRenewal, PremiumInterval } from './enums.js'

export const INTERVAL_MONTHS: Readonly<Record<PremiumInterval, number>> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
}

export interface ContractTerms {
  startDate: string
  interval: PremiumInterval
  minimumTermMonths: number | null
  noticeMonths: number
  renewal: ContractRenewal
  renewalMonths: number | null
}

export interface ContractEnd {
  /** Next possible end of the contract. */
  endDate: string
  /** Last day a cancellation reaches that end (end date minus the notice period). */
  cancellableBy: string
}

const toIso = (date: Date) => date.toISOString().slice(0, 10)

/** `date` plus `months`, keeping its day of month or clamping to the month's last day. */
export function addMonthsClamped(date: string, months: number): string {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7)) - 1 + months
  const day = Number(date.slice(8, 10))
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return toIso(new Date(Date.UTC(year, month, Math.min(day, last))))
}

const addDays = (date: string, days: number) =>
  toIso(new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000))

/** Amount per month, half-even to the cent (quarterly ÷ 3, half-yearly ÷ 6, yearly ÷ 12). */
export function monthlyEquivalentCents(amountCents: number, interval: PremiumInterval): number {
  const months = INTERVAL_MONTHS[interval]
  const whole = Math.floor(amountCents / months)
  const rest = amountCents - whole * months
  if (rest * 2 < months) return whole
  if (rest * 2 > months) return whole + 1
  return whole % 2 === 0 ? whole : whole + 1
}

/**
 * Next payment on or after the day after the last payment (or on/after `today` without one),
 * stepping from the start date by the interval so month ends stay month ends.
 */
export function nextPaymentDate(
  terms: Pick<ContractTerms, 'startDate' | 'interval'>,
  lastPaymentDate: string | null,
  today: string,
): string {
  const step = INTERVAL_MONTHS[terms.interval]
  const after = lastPaymentDate ? addDays(lastPaymentDate, Math.max(1, step * 15)) : today
  let k = 0
  let date = terms.startDate
  while (date < after && k < 10_000) {
    k++
    date = addMonthsClamped(terms.startDate, k * step)
  }
  return date
}

/**
 * Next possible end and the last day to cancel for it (018 R5). Without a minimum term the
 * contract ends every month (renewal `monthly`) or every `renewalMonths`; with a minimum
 * term the first end is start + term − 1 day, later ends follow the renewal rule.
 */
export function contractEnd(terms: ContractTerms, today: string): ContractEnd {
  const term = terms.minimumTermMonths ?? 0
  const step = terms.renewal === 'extend' ? (terms.renewalMonths ?? 12) : 1
  const endAfter = (months: number) => addDays(addMonthsClamped(terms.startDate, months), -1)
  for (let j = term === 0 ? 1 : 0; j < 10_000; j++) {
    const endDate = endAfter(term + j * step)
    const cancellableBy =
      terms.noticeMonths === 0
        ? endDate
        : addDays(addMonthsClamped(addDays(endDate, 1), -terms.noticeMonths), -1)
    if (cancellableBy >= today) return { endDate, cancellableBy }
  }
  throw new Error('contract end out of range')
}
