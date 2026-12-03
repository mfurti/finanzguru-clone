/**
 * Budget periods (month / quarter / year) on `YYYY-MM-DD` strings, computed in UTC.
 * Shared by the API (budget, cash flow) and the web (period switchers, 017), so both
 * always compute the same ranges for the owner's budget month start (014).
 */

export type Granularity = 'month' | 'quarter' | 'year'

export interface PeriodBounds {
  from: string
  to: string
  label: string
}

const MONTHS_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
]

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Adds months, clamping to the last day (31.03 − 1 month = 28/29.02). */
function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, lastDay))
  return toIsoDate(d)
}

/**
 * Month / quarter / year containing `anchor`, with a German label.
 *
 * `startDay` (014 budget month start, 1–28): a budget month starts on that day of the previous
 * calendar month, so with 25 "November" covers 25.10.–24.11.; quarters and years shift the
 * same way. A date on or after the start day belongs to the next month. The label names the
 * month the period ends in.
 */
export function periodBounds(granularity: Granularity, anchor: string, startDay = 1): PeriodBounds {
  const shifted = startDay > 1 && Number(anchor.slice(8, 10)) >= startDay
  const effective = shifted ? addMonths(`${anchor.slice(0, 7)}-01`, 1) : anchor
  const year = Number(effective.slice(0, 4))
  const month = Number(effective.slice(5, 7)) - 1
  let startMonth: number
  let months: number
  let label: string
  switch (granularity) {
    case 'month':
      startMonth = month
      months = 1
      label = `${MONTHS_DE[month]} ${year}`
      break
    case 'quarter':
      startMonth = Math.floor(month / 3) * 3
      months = 3
      label = `Q${startMonth / 3 + 1} ${year}`
      break
    case 'year':
      startMonth = 0
      months = 12
      label = String(year)
      break
  }
  if (startDay > 1) {
    const from = toIsoDate(new Date(Date.UTC(year, startMonth - 1, startDay)))
    const to = toIsoDate(new Date(Date.UTC(year, startMonth + months - 1, startDay - 1)))
    return { from, to, label }
  }
  const from = toIsoDate(new Date(Date.UTC(year, startMonth, 1)))
  const to = toIsoDate(new Date(Date.UTC(year, startMonth + months, 0)))
  return { from, to, label }
}

/** Moves the anchor by `steps` periods (negative = back) and returns that period. */
export function shiftPeriod(
  granularity: Granularity,
  anchor: string,
  steps: number,
  startDay = 1,
): PeriodBounds {
  const monthsPerStep = granularity === 'month' ? 1 : granularity === 'quarter' ? 3 : 12
  // The last day always lies in the period's labelled month, also with a shifted start.
  const end = periodBounds(granularity, anchor, startDay).to
  return periodBounds(
    granularity,
    addMonths(`${end.slice(0, 7)}-01`, steps * monthsPerStep - (monthsPerStep - 1)),
    startDay,
  )
}

/**
 * The period whose bounds are exactly `from`–`to` (month first, then quarter, then year),
 * or `null` for an open or custom range (017: the switcher names it or shows "Eigener Zeitraum").
 */
export function matchPeriod(
  from: string,
  to: string,
  startDay = 1,
): { granularity: Granularity; bounds: PeriodBounds } | null {
  if (!from || !to) return null
  for (const granularity of ['month', 'quarter', 'year'] as const) {
    const bounds = periodBounds(granularity, to, startDay)
    if (bounds.from === from && bounds.to === to) return { granularity, bounds }
  }
  return null
}

/**
 * The periods of the last `years` calendar years up to the one containing `today`, newest
 * first. A period belongs to the year its label names (the year it ends in).
 */
export function periodChoices(
  granularity: Granularity,
  today: string,
  startDay = 1,
  years = 5,
): PeriodBounds[] {
  const current = shiftPeriod(granularity, today, 0, startDay)
  const firstYear = Number(current.to.slice(0, 4)) - (years - 1)
  const result: PeriodBounds[] = []
  for (let step = 0; ; step--) {
    const bounds = shiftPeriod(granularity, today, step, startDay)
    if (Number(bounds.to.slice(0, 4)) < firstYear) break
    result.push(bounds)
  }
  return result
}
