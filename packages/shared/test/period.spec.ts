import { describe, expect, it } from 'vitest'
import {
  type Granularity,
  matchPeriod,
  periodBounds,
  periodChoices,
  shiftPeriod,
} from '../src/period'

const GRANULARITIES: Granularity[] = ['month', 'quarter', 'year']

describe('periodBounds (moved from the API, 017 T001)', () => {
  it('keeps the calendar ranges for start day 1', () => {
    expect(periodBounds('month', '2026-11-17')).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      label: 'November 2026',
    })
    expect(periodBounds('quarter', '2026-11-17')).toEqual({
      from: '2026-10-01',
      to: '2026-12-31',
      label: 'Q4 2026',
    })
    expect(periodBounds('year', '2024-02-29')).toEqual({
      from: '2024-01-01',
      to: '2024-12-31',
      label: '2024',
    })
  })

  it('shifts the start with a budget month start of 25', () => {
    expect(periodBounds('month', '2026-12-10', 25)).toEqual({
      from: '2026-11-25',
      to: '2026-12-24',
      label: 'Dezember 2026',
    })
    // A date on or after the start day belongs to the next month.
    expect(periodBounds('month', '2026-12-25', 25).label).toBe('Januar 2027')
    expect(periodBounds('year', '2026-06-01', 25)).toMatchObject({
      from: '2025-12-25',
      to: '2026-12-24',
    })
  })
})

describe('matchPeriod (017)', () => {
  for (const startDay of [1, 25]) {
    for (const granularity of GRANULARITIES) {
      it(`recognises every ${granularity} of five years (start day ${startDay})`, () => {
        for (const bounds of periodChoices(granularity, '2026-12-03', startDay)) {
          const match = matchPeriod(bounds.from, bounds.to, startDay)
          expect(match).toEqual({ granularity, bounds })
        }
      })
    }
  }

  it('returns null for custom and open ranges', () => {
    expect(matchPeriod('2026-11-03', '2026-11-17')).toBeNull()
    expect(matchPeriod('2026-11-01', '')).toBeNull()
    expect(matchPeriod('', '2026-11-30')).toBeNull()
    expect(matchPeriod('', '')).toBeNull()
    // Calendar month bounds are custom when the budget month starts on the 25th.
    expect(matchPeriod('2026-11-01', '2026-11-30', 25)).toBeNull()
  })
})

describe('periodChoices (017)', () => {
  it('lists months of five years up to the current one, newest first', () => {
    const months = periodChoices('month', '2026-12-03')
    expect(months).toHaveLength(12 * 5)
    expect(months[0]?.label).toBe('Dezember 2026')
    expect(months.at(-1)?.label).toBe('Januar 2022')
  })

  it('in January starts with that month', () => {
    const months = periodChoices('month', '2027-01-05')
    expect(months[0]?.label).toBe('Januar 2027')
    expect(months).toHaveLength(1 + 12 * 4)
  })

  it('lists quarters and years', () => {
    expect(
      periodChoices('quarter', '2026-12-03')
        .map((p) => p.label)
        .slice(0, 2),
    ).toEqual(['Q4 2026', 'Q3 2026'])
    expect(periodChoices('year', '2026-12-03').map((p) => p.label)).toEqual([
      '2026',
      '2025',
      '2024',
      '2023',
      '2022',
    ])
  })

  it('follows a budget month start of 25', () => {
    const [current] = periodChoices('month', '2026-12-27', 25)
    expect(current).toEqual({ from: '2026-12-25', to: '2027-01-24', label: 'Januar 2027' })
  })

  it('steps consistently with shiftPeriod', () => {
    const months = periodChoices('month', '2026-12-03', 25)
    expect(months[1]).toEqual(shiftPeriod('month', '2026-12-03', -1, 25))
  })
})
