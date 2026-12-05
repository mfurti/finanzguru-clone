/**
 * Recurring payments (018 R4): bookings of the same counterparty in a regular rhythm with
 * similar amounts. Used for contract suggestions, regular income in the Prognose and – in
 * its strict form – for insurance suggestions (012 P14).
 */
import type { MoneyDirection, PremiumInterval } from '@finance/shared'

export interface RecurringBooking {
  date: string
  /** Signed cents: negative = payment, positive = income. */
  amountCents: number
  counterparty: string | null
}

export interface RecurringSeries {
  /** `<normalized counterparty>|<direction>|<interval>`. */
  key: string
  normalized: string
  /** Original spelling of the latest booking. */
  counterparty: string
  direction: MoneyDirection
  interval: PremiumInterval
  /** Absolute amount of the latest booking. */
  amountCents: number
  count: number
  firstDate: string
  lastDate: string
  /** Median day of month of the series' bookings. */
  usualDay: number
  /** Dates of the bookings that form the series, oldest first. */
  dates: string[]
}

export interface DetectOptions {
  /** Minimum number of bookings in the series. */
  minCount: number
  direction: MoneyDirection
  /**
   * `true`: all bookings of a counterparty must form one series (strict, insurance).
   * `false`: per amount cluster, the newest unbroken run counts (contracts, income).
   */
  whole?: boolean
}

/** Gap in days per interval with the tolerance accepted around it. */
export const INTERVAL_BANDS: readonly [PremiumInterval, number, number][] = [
  ['monthly', 23, 38],
  ['quarterly', 80, 100],
  ['semiannual', 170, 195],
  ['annual', 350, 380],
]

/** Lower case, letters and digits only: "R+V Lebensversicherung AG" → "rvlebensversicherungag". */
export function normalizeCounterparty(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]/g, '')
    .slice(0, 150)
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

const within10 = (amount: number, reference: number) =>
  Math.abs(amount - reference) <= reference * 0.1

const bandOf = (gap: number) => INTERVAL_BANDS.find(([, min, max]) => gap >= min && gap <= max)

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) / 2)]!
}

function toSeries(
  normalized: string,
  run: RecurringBooking[],
  interval: PremiumInterval,
  direction: MoneyDirection,
): RecurringSeries {
  const last = run.at(-1)!
  return {
    key: `${normalized}|${direction}|${interval}`,
    normalized,
    counterparty: last.counterparty!,
    direction,
    interval,
    amountCents: Math.abs(last.amountCents),
    count: run.length,
    firstDate: run[0]!.date,
    lastDate: last.date,
    usualDay: median(run.map((booking) => Number(booking.date.slice(8, 10)))),
    dates: run.map((booking) => booking.date),
  }
}

/** Strict: every gap in one band, every amount within ±10 % of the last one. */
function wholeSeries(sorted: RecurringBooking[]): [RecurringBooking[], PremiumInterval] | null {
  const gaps = sorted.slice(1).map((booking, i) => daysBetween(sorted[i]!.date, booking.date))
  const band = INTERVAL_BANDS.find(([, min, max]) => gaps.every((gap) => gap >= min && gap <= max))
  if (!band) return null
  const amount = Math.abs(sorted.at(-1)!.amountCents)
  if (sorted.some((booking) => !within10(Math.abs(booking.amountCents), amount))) return null
  return [sorted, band[0]]
}

/** Newest unbroken run: from the last booking backwards while gaps stay in the last gap's band. */
function trailingRun(sorted: RecurringBooking[]): [RecurringBooking[], PremiumInterval] | null {
  if (sorted.length < 2) return null
  const band = bandOf(daysBetween(sorted.at(-2)!.date, sorted.at(-1)!.date))
  if (!band) return null
  const amount = Math.abs(sorted.at(-1)!.amountCents)
  const run = [sorted.at(-1)!]
  for (let i = sorted.length - 2; i >= 0; i--) {
    const gap = daysBetween(sorted[i]!.date, run[0]!.date)
    if (gap < band[1] || gap > band[2] || !within10(Math.abs(sorted[i]!.amountCents), amount)) break
    run.unshift(sorted[i]!)
  }
  return [run, band[0]]
}

/** Groups bookings of one counterparty by amount (±10 % of the cluster's latest amount). */
function amountClusters(sorted: RecurringBooking[]): RecurringBooking[][] {
  const clusters: RecurringBooking[][] = []
  for (const booking of [...sorted].reverse()) {
    const amount = Math.abs(booking.amountCents)
    const cluster = clusters.find((list) => within10(amount, Math.abs(list[0]!.amountCents)))
    if (cluster) cluster.push(booking)
    else clusters.push([booking])
  }
  return clusters.map((list) => list.reverse())
}

/** Recurring series of the given direction, largest amount first. */
export function detectRecurring(
  bookings: readonly RecurringBooking[],
  options: DetectOptions,
): RecurringSeries[] {
  const sign = options.direction === 'out' ? -1 : 1
  const groups = new Map<string, RecurringBooking[]>()
  for (const booking of bookings) {
    if (!booking.counterparty || Math.sign(booking.amountCents) !== sign) continue
    const name = normalizeCounterparty(booking.counterparty)
    if (!name) continue
    groups.set(name, [...(groups.get(name) ?? []), booking])
  }

  const result: RecurringSeries[] = []
  for (const [name, list] of groups) {
    if (list.length < options.minCount) continue
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date))
    const candidates = options.whole ? [sorted] : amountClusters(sorted)
    for (const candidate of candidates) {
      const found = options.whole ? wholeSeries(candidate) : trailingRun(candidate)
      if (!found || found[0].length < options.minCount) continue
      result.push(toSeries(name, found[0], found[1], options.direction))
    }
  }
  return result.sort((a, b) => b.amountCents - a.amountCents)
}

/** Typical gap per interval in days, for "is this series still running?". */
const INTERVAL_DAYS: Readonly<Record<PremiumInterval, number>> = {
  monthly: 31,
  quarterly: 92,
  semiannual: 183,
  annual: 366,
}

/** A series is current when its last booking is at most 1.5 intervals (+7 days) ago. */
export function isCurrentSeries(series: RecurringSeries, today: string): boolean {
  return daysBetween(series.lastDate, today) <= INTERVAL_DAYS[series.interval] * 1.5 + 7
}
