import { describe, expect, it } from 'vitest'
import {
  daysInclusive,
  forecastPeriod,
  type ForecastInput,
  variableRate,
} from '../../src/domain/forecast'

const base = (patch: Partial<ForecastInput> = {}): ForecastInput => ({
  today: '2026-12-04',
  from: '2026-12-01',
  to: '2026-12-31',
  balanceTodayCents: 320015,
  actual: [
    {
      key: 'income:eltern',
      label: 'Eltern',
      kind: 'income',
      date: '2026-12-01',
      amountCents: 60000,
    },
    { key: 'fixed', label: 'fixed', kind: 'fixed', date: '2026-12-01', amountCents: 43499 },
    { key: 'variable', label: 'variable', kind: 'variable', date: '2026-12-03', amountCents: 5830 },
  ],
  expected: [
    {
      key: 'income:job',
      label: 'Werkstudentenjob',
      kind: 'income',
      date: '2026-12-28',
      amountCents: 52000,
    },
    { key: 'expected:oma', label: 'Oma', kind: 'income', date: '2026-12-24', amountCents: 8000 },
    { key: 'fixed', label: 'fixed', kind: 'fixed', date: '2026-12-05', amountCents: 2990 },
    { key: 'fixed', label: 'fixed', kind: 'fixed', date: '2026-12-22', amountCents: 14751 },
    { key: 'saving', label: 'saving', kind: 'saving', date: '2026-12-15', amountCents: 5000 },
  ],
  variable: { avg: 1268.5, low: 1000, high: 1500, basisMonths: 3 },
  limitCents: null,
  actualCourse: [
    { date: '2026-12-01', balanceCents: 325000 },
    { date: '2026-12-04', balanceCents: 320015 },
  ],
  ...patch,
})

describe('forecast (018 T018)', () => {
  it('counts days and variable rates', () => {
    expect(daysInclusive('2026-12-05', '2026-12-31')).toBe(27)
    expect(daysInclusive('2027-01-01', '2026-12-31')).toBe(0)
    expect(variableRate([])).toBeNull()
    expect(
      variableRate([
        { variableCents: 31000, days: 31 },
        { variableCents: 60000, days: 30 },
        { variableCents: 0, days: 0 },
      ]),
    ).toEqual({ avg: 91000 / 61, low: 1000, high: 2000, basisMonths: 2 })
  })

  it('builds the income-surplus statement with actual and expected columns', () => {
    const result = forecastPeriod(base())
    // Usual December (31 days × 12,685 €) minus the 58,30 € already spent.
    const variable = Math.round(1268.5 * 31) - 5830
    expect(result.incomeCents).toEqual({ actual: 60000, expected: 60000, total: 120000 })
    expect(result.expenseCents).toEqual({
      actual: 43499 + 5830,
      expected: 2990 + 14751 + variable,
      total: 43499 + 5830 + 2990 + 14751 + variable,
    })
    expect(result.surplusCents.total).toBe(result.incomeCents.total - result.expenseCents.total)
    expect(result.savingCents).toEqual({ actual: 0, expected: 5000, total: 5000 })
    expect(result.expectedBalanceCents).toBe(320015 + 60000 - (2990 + 14751 + variable) - 5000)
    expect(result.rows.map((row) => row.key)).toEqual([
      'income:eltern',
      'income:job',
      'expected:oma',
      'fixed',
      'variable',
      'saving',
    ])
    expect(result.rows.find((row) => row.key === 'fixed')!.expectedDate).toBe('2026-12-05')
    expect(result.rangeCents).toEqual({
      low: result.expectedBalanceCents + variable - (1500 * 31 - 5830),
      high: result.expectedBalanceCents + variable - (1000 * 31 - 5830),
    })
    expect(result.missing).toEqual([])
  })

  it('draws the course and finds the lowest point before the salary', () => {
    const result = forecastPeriod(base({ limitCents: 300000 }))
    expect(result.course[0]).toMatchObject({ date: '2026-12-01', actual: true })
    expect(result.course.at(-1)).toMatchObject({ date: '2026-12-31', actual: false })
    expect(result.course.at(-1)!.balanceCents).toBe(result.expectedBalanceCents)
    // After the fixed costs on the 22nd, before the gift on the 24th.
    expect(result.lowest.date).toBe('2026-12-23')
    expect(result.belowLimit).toBe(true)
    expect(forecastPeriod(base({ limitCents: 100 })).belowLimit).toBe(false)
  })

  it('on the first day has no actual part; without basis months no variable estimate', () => {
    const result = forecastPeriod(
      base({ today: '2026-12-01', actual: [], variable: null, actualCourse: [] }),
    )
    expect(result.incomeCents.actual).toBe(0)
    expect(result.rangeCents).toBeNull()
    expect(result.basisMonths).toBe(0)
    expect(result.missing).toEqual(['variable'])
    expect(result.rows.find((row) => row.key === 'variable')!.totalCents).toBe(0)
  })

  it('says when no income is known', () => {
    const result = forecastPeriod(
      base({
        actual: [],
        expected: [],
        variable: { avg: 1000, low: 1000, high: 1000, basisMonths: 1 },
      }),
    )
    expect(result.missing).toEqual(['income'])
    expect(result.basisMonths).toBe(1)
  })

  it('works for a whole year as the period', () => {
    const result = forecastPeriod(
      base({ from: '2026-01-01', to: '2026-12-31', today: '2026-06-30' }),
    )
    expect(result.course.filter((point) => !point.actual)).toHaveLength(184)
  })
})
