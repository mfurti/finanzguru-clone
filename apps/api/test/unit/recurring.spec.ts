import { describe, expect, it } from 'vitest'
import {
  detectRecurring,
  normalizeCounterparty,
  type RecurringBooking,
} from '../../src/domain/recurring'

/** Monthly bookings on `day` from `start` (YYYY-MM) for `count` months. */
function monthly(
  counterparty: string,
  amountCents: number,
  start: string,
  count: number,
  day = 15,
): RecurringBooking[] {
  const [year, month] = start.split('-').map(Number) as [number, number]
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 + i, 1))
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
    d.setUTCDate(Math.min(day, last))
    return { date: d.toISOString().slice(0, 10), amountCents, counterparty }
  })
}

const out = { minCount: 3, direction: 'out' as const }

describe('recurring payments (018 T002)', () => {
  it('normalizes counterparties to letters and digits', () => {
    expect(normalizeCounterparty('R+V Lebensversicherung AG')).toBe('rvlebensversicherungag')
  })

  it('finds a monthly payment with its usual day and key', () => {
    const [series] = detectRecurring(monthly('Streaming GmbH', -1399, '2026-06', 5, 22), out)
    expect(series).toMatchObject({
      key: 'streaminggmbh|out|monthly',
      direction: 'out',
      interval: 'monthly',
      amountCents: 1399,
      count: 5,
      firstDate: '2026-06-22',
      lastDate: '2026-10-22',
      usualDay: 22,
    })
  })

  it.each([
    ['quarterly', ['2026-01-05', '2026-04-05', '2026-07-06']],
    ['semiannual', ['2025-03-01', '2025-09-01', '2026-03-02']],
    ['annual', ['2024-02-10', '2025-02-10', '2026-02-11']],
  ])('finds a %s rhythm', (interval, dates) => {
    const bookings = dates.map((date) => ({ date, amountCents: -32000, counterparty: 'Uni' }))
    expect(detectRecurring(bookings, out)[0]?.interval).toBe(interval)
  })

  it('needs the minimum count and the direction', () => {
    expect(detectRecurring(monthly('Gym', -2990, '2026-09', 2), out)).toEqual([])
    expect(
      detectRecurring(monthly('Gym', -2990, '2026-08', 3), { ...out, direction: 'in' }),
    ).toEqual([])
    const income = detectRecurring(monthly('Eltern', 60000, '2026-05', 6, 1), {
      minCount: 3,
      direction: 'in',
    })
    expect(income[0]).toMatchObject({ direction: 'in', key: 'eltern|in|monthly', usualDay: 1 })
  })

  it('keeps the newest unbroken run and ignores older gaps', () => {
    const bookings = [
      { date: '2025-01-15', amountCents: -1499, counterparty: 'Mobilfunk' },
      ...monthly('Mobilfunk', -1499, '2026-07', 4),
    ]
    expect(detectRecurring(bookings, out)[0]).toMatchObject({ count: 4, firstDate: '2026-07-15' })
  })

  it('separates amount clusters of one counterparty', () => {
    const bookings = [
      ...monthly('Shop', -999, '2026-05', 4, 3),
      { date: '2026-06-20', amountCents: -12000, counterparty: 'Shop' },
      { date: '2026-08-11', amountCents: -4590, counterparty: 'Shop' },
    ]
    const series = detectRecurring(bookings, out)
    expect(series).toHaveLength(1)
    expect(series[0]).toMatchObject({ amountCents: 999, count: 4 })
  })

  it('stops at an amount change of more than 10 %', () => {
    const bookings = [
      ...monthly('Mobilfunk', -1299, '2026-03', 4),
      ...monthly('Mobilfunk', -1499, '2026-07', 3),
    ]
    expect(detectRecurring(bookings, out)[0]).toMatchObject({ amountCents: 1499, count: 3 })
  })

  it('handles month-end dates', () => {
    const series = detectRecurring(monthly('Miete', -42000, '2026-01', 4, 31), out)
    expect(series[0]).toMatchObject({ interval: 'monthly', count: 4 })
  })

  it('whole mode needs every booking in one series', () => {
    const bookings = [
      { date: '2025-01-15', amountCents: -1499, counterparty: 'Mobilfunk' },
      ...monthly('Mobilfunk', -1499, '2026-07', 4),
    ]
    expect(detectRecurring(bookings, { ...out, whole: true })).toEqual([])
  })
})
