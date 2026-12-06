import type { CategoryInfo } from '../../src/domain/cashflow'
import { describe, expect, it } from 'vitest'
import {
  type AnalysisTx,
  budgetMonths,
  counterparties,
  kpis,
  markDepotTransfers,
  monthRows,
  periodSummary,
  sumsBetween,
} from '../../src/domain/account-analysis'
import { lastPeriods } from '../../src/domain/period'

const categories = new Map<string, CategoryInfo>([
  ['food', { id: 'food', parentId: null, name: 'Lebensmittel', kind: 'expense', color: 'x' }],
  ['salary', { id: 'salary', parentId: null, name: 'Gehalt', kind: 'income', color: 'x' }],
  ['save', { id: 'save', parentId: null, name: 'Wertpapieranlage', kind: 'savings', color: 'x' }],
])
const tx = (
  bookingDate: string,
  amountCents: number,
  extra: Partial<AnalysisTx> = {},
): AnalysisTx => ({
  bookingDate,
  amountCents,
  type: amountCents >= 0 ? 'income' : 'expense',
  categoryId: null,
  ...extra,
})

describe('account analysis domain (018 T003)', () => {
  it('splits income, consumption and saved; transfers are neutral', () => {
    const sums = sumsBetween(
      [
        tx('2026-11-01', 120000, { categoryId: 'salary' }),
        tx('2026-11-03', -40000, { categoryId: 'food' }),
        tx('2026-11-05', -5000, { categoryId: 'save' }),
        tx('2026-11-06', -30000, { type: 'transfer' }),
        tx('2026-11-07', 30000, { type: 'transfer' }),
        tx('2026-11-08', -10000, { type: 'transfer', toDepot: true }),
        tx('2026-12-01', -999),
      ],
      categories,
      '2026-11-01',
      '2026-11-30',
    )
    expect(sums).toEqual({
      incomeCents: 120000,
      consumptionCents: 40000,
      savedCents: 15000,
      saldoCents: 65000,
      savingsRate: '0.666667',
    })
  })

  it('money taken back from the depot lowers saved; month sums equal the raw bookings (SC-002)', () => {
    const txs = [
      tx('2026-11-02', 2000, { type: 'transfer', toDepot: true }),
      tx('2026-11-04', -1234),
      tx('2026-11-09', 4321),
    ]
    const sums = sumsBetween(txs, categories, '2026-11-01', '2026-11-30')
    expect(sums.savedCents).toBe(-2000)
    expect(sums.saldoCents).toBe(txs.reduce((sum, row) => sum + row.amountCents, 0))
  })

  it('has no savings rate without income', () => {
    expect(
      sumsBetween([tx('2026-11-04', -100)], categories, '2026-11-01', '2026-11-30').savingsRate,
    ).toBeNull()
  })

  it('builds month rows with the prior-year change and budget month start 25', () => {
    const periods = lastPeriods('month', '2026-11-20', 2, 25)
    expect(periods.map((p) => [p.from, p.to])).toEqual([
      ['2026-09-25', '2026-10-24'],
      ['2026-10-25', '2026-11-24'],
    ])
    const rows = monthRows(
      [
        tx('2025-11-01', -10000),
        tx('2026-11-01', -12500),
        tx('2026-11-20', 50000),
        tx('2026-10-01', -100),
      ],
      categories,
      periods,
      '2026-11-10',
      25,
    )
    expect(rows[1]).toMatchObject({
      label: 'November 2026',
      consumptionCents: 12500,
      consumptionChange: '0.25',
      incomeChange: null,
      isCurrent: true,
    })
    expect(rows[1]!.incomeChange).toBeNull()
    expect(rows[0]).toMatchObject({ consumptionChange: null, isCurrent: false })
  })

  it('key figures skip the current month and months before the first booking', () => {
    const rows = monthRows(
      [
        tx('2026-09-10', 100000),
        tx('2026-09-12', -60000),
        tx('2026-10-10', 100000),
        tx('2026-10-11', -40001),
        tx('2026-11-02', -99999),
      ],
      categories,
      lastPeriods('month', '2026-11-15', 4),
      '2026-11-15',
    )
    expect(kpis(rows, '2026-09-10', 300000)).toEqual({
      avgIncomeCents: 100000,
      avgConsumptionCents: 50000,
      savingsRate: '0.499995',
      reserveMonths: '6',
    })
    expect(kpis(rows, null, 300000).reserveMonths).toBeNull()
  })

  it('marks transfers to depots by IBAN or name', () => {
    const marked = markDepotTransfers(
      [
        {
          ...tx('2026-11-01', -25000, { type: 'transfer' }),
          counterparty: 'x',
          counterpartyIban: 'DE89 3704 0044 0532 0130 00',
        },
        {
          ...tx('2026-11-01', -25000, { type: 'transfer' }),
          counterparty: 'Demo Referenzkonto',
          counterpartyIban: null,
        },
        {
          ...tx('2026-11-01', -25000, { type: 'transfer' }),
          counterparty: 'Tagesgeld',
          counterpartyIban: null,
        },
        { ...tx('2026-11-01', -25000), counterparty: 'Demo Referenzkonto', counterpartyIban: null },
      ],
      [{ name: 'Demo Referenzkonto', iban: 'DE89370400440532013000' }],
    )
    expect(marked.map((row) => row.toDepot)).toEqual([true, true, false, false])
  })

  it('groups payees and payers by counterparty, without transfers (018 T023)', () => {
    const row = (
      date: string,
      cents: number,
      counterparty: string | null,
      extra: Partial<AnalysisTx> = {},
    ) => ({
      ...tx(date, cents, extra),
      counterparty,
    })
    const result = counterparties([
      row('2026-11-01', -420, 'SUPERMARKT A'),
      row('2026-11-08', -381, 'Supermarkt A'),
      row('2026-11-03', -42000, 'Miete WG'),
      row('2026-11-01', 60000, 'Eltern'),
      row('2026-11-05', -30000, 'Tagesgeld', { type: 'transfer' }),
      row('2026-11-06', -25000, 'Depot', { type: 'transfer', toDepot: true }),
      row('2026-11-07', -100, null),
    ])
    expect(result.payees).toEqual([
      { key: 'mietewg', name: 'Miete WG', count: 1, sumCents: 42000, averageCents: 42000 },
      { key: 'supermarkta', name: 'Supermarkt A', count: 2, sumCents: 801, averageCents: 400 },
    ])
    expect(result.payers).toEqual([
      { key: 'eltern', name: 'Eltern', count: 1, sumCents: 60000, averageCents: 60000 },
    ])
  })
})

describe('period summary (019 T003)', () => {
  it('counts the budget months of a period', () => {
    expect(budgetMonths('2026-11-01', '2026-11-30')).toBe(1)
    expect(budgetMonths('2026-10-01', '2026-12-31')).toBe(3)
    expect(budgetMonths('2026-01-01', '2026-12-31')).toBe(12)
    expect(budgetMonths('2026-11-25', '2026-12-24', 25)).toBe(1)
    expect(budgetMonths('2026-11-10', '2026-12-05')).toBe(2)
  })

  it('sums the period and averages per month half-even', () => {
    const txs = [
      tx('2026-10-05', 1001),
      tx('2026-11-05', 1000),
      tx('2026-12-05', 1000),
      tx('2026-11-10', -500, { categoryId: 'food' }),
      tx('2026-12-10', -1, { categoryId: 'food' }),
      tx('2026-09-30', 99_999),
    ]
    const result = periodSummary(txs, categories, '2026-10-01', '2026-12-31', 3)
    expect(result.incomeCents).toBe(3001)
    expect(result.consumptionCents).toBe(501)
    expect(result.months).toBe(3)
    // 3001 / 3 = 1000.33 → 1000; 501 / 3 = 167
    expect(result.avgIncomeCents).toBe(1000)
    expect(result.avgConsumptionCents).toBe(167)
    const half = periodSummary([tx('2026-11-05', 5)], categories, '2026-10-01', '2026-11-30', 2)
    expect(half.avgIncomeCents).toBe(2)
  })
})
