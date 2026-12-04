import type { InsuranceType, PremiumInterval } from '@finance/shared'
import { detectRecurring, normalizeCounterparty } from './recurring'

export { normalizeCounterparty } from './recurring'

/** An outgoing booking in a Versicherung category (amount negative, cents). */
export interface InsuranceBooking {
  date: string
  amountCents: number
  counterparty: string | null
  /** Name of the (sub) category, used to guess the insurance type. */
  categoryName: string | null
}

export interface InsuranceSuggestion {
  key: string
  counterparty: string
  amountCents: number
  interval: PremiumInterval
  type: InsuranceType
  count: number
  firstDate: string
  lastDate: string
}

const TYPES: [RegExp, InsuranceType][] = [
  [/kranken/i, 'health'],
  [/risiko|lebensvers/i, 'term_life'],
  [/haftpflicht/i, 'liability'],
  [/hausrat|wohngeb/i, 'household'],
  [/berufsunf/i, 'disability'],
  [/kfz|auto/i, 'car'],
  [/rechtsschutz/i, 'legal'],
]

/**
 * Recurring insurance payments (012 P14): bookings of the same counterparty, at least two,
 * all gaps within one interval band and every amount within ±10 % of the last one, become a
 * suggestion. Counterparties that already have a contract or were dismissed are skipped.
 */
export function detectInsuranceSuggestions(
  bookings: readonly InsuranceBooking[],
  existingProviders: readonly string[],
  dismissed: ReadonlySet<string>,
): InsuranceSuggestion[] {
  const known = existingProviders.map(normalizeCounterparty).filter(Boolean)
  const categories = new Map<string, string>()
  for (const booking of bookings) {
    if (!booking.counterparty) continue
    const name = normalizeCounterparty(booking.counterparty)
    categories.set(name, `${categories.get(name) ?? ''} ${booking.categoryName ?? ''}`)
  }
  return detectRecurring(
    bookings.map((booking) => ({ ...booking })),
    { minCount: 2, direction: 'out', whole: true },
  )
    .filter(
      (series) =>
        !known.some(
          (provider) =>
            provider.includes(series.normalized) || series.normalized.includes(provider),
        ),
    )
    .map((series) => ({ series, key: `${series.normalized}:${series.interval}` }))
    .filter(({ key }) => !dismissed.has(key))
    .map(({ series, key }) => ({
      key,
      counterparty: series.counterparty,
      amountCents: series.amountCents,
      interval: series.interval,
      type:
        TYPES.find(([pattern]) => pattern.test(categories.get(series.normalized) ?? ''))?.[1] ??
        'other',
      count: series.count,
      firstDate: series.firstDate,
      lastDate: series.lastDate,
    }))
}
