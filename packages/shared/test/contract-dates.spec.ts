import { describe, expect, it } from 'vitest'
import {
  addMonthsClamped,
  contractEnd,
  type ContractTerms,
  monthlyEquivalentCents,
  nextPaymentDate,
} from '../src/contract-dates'

const terms = (patch: Partial<ContractTerms> = {}): ContractTerms => ({
  startDate: '2025-02-01',
  interval: 'monthly',
  minimumTermMonths: null,
  noticeMonths: 0,
  renewal: 'monthly',
  renewalMonths: null,
  ...patch,
})

describe('contract dates (018 T011)', () => {
  it('adds months and clamps to the month end', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonthsClamped('2026-03-31', -1)).toBe('2026-02-28')
    expect(addMonthsClamped('2026-11-15', 14)).toBe('2028-01-15')
  })

  it.each([
    [1499, 'monthly', 1499],
    [32000, 'semiannual', 5333],
    [5820, 'annual', 485],
    [1000, 'quarterly', 333],
    [6, 'annual', 0],
    [18, 'annual', 2],
    [30, 'annual', 2],
  ] as const)('monthly equivalent of %i %s is %i (half-even)', (amount, interval, expected) => {
    expect(monthlyEquivalentCents(amount, interval)).toBe(expected)
  })

  it('finds the next payment from the last one or from today', () => {
    const monthly = terms({ startDate: '2025-01-31' })
    expect(nextPaymentDate(monthly, '2026-11-30', '2026-12-04')).toBe('2026-12-31')
    expect(nextPaymentDate(monthly, '2027-01-31', '2027-02-01')).toBe('2027-02-28')
    expect(nextPaymentDate(monthly, null, '2026-12-04')).toBe('2026-12-31')
    const yearly = terms({ startDate: '2024-03-01', interval: 'annual' })
    expect(nextPaymentDate(yearly, '2026-03-01', '2026-12-04')).toBe('2027-03-01')
    expect(nextPaymentDate(terms({ startDate: '2027-01-01' }), null, '2026-12-04')).toBe(
      '2027-01-01',
    )
  })

  // SC-003: minimum terms 1, 12, 24 months with notice 0, 1, 3 months.
  it.each([
    [1, 0, '2026-12-04', '2026-12-31', '2026-12-31'],
    [1, 1, '2026-12-04', '2027-01-31', '2026-12-31'],
    [12, 0, '2025-06-01', '2026-01-31', '2026-01-31'],
    [12, 1, '2025-06-01', '2026-01-31', '2025-12-31'],
    [12, 3, '2025-06-01', '2026-01-31', '2025-10-31'],
    [24, 0, '2026-12-04', '2027-01-31', '2027-01-31'],
    [24, 1, '2026-12-04', '2027-01-31', '2026-12-31'],
    // The first end (31.01.2027) can no longer be reached on 04.12.2026: monthly after it.
    [24, 3, '2026-12-04', '2027-03-31', '2026-12-31'],
  ])(
    'term %i months, notice %i, on %s: end %s, cancellable by %s',
    (term, notice, today, end, by) => {
      const result = contractEnd(terms({ minimumTermMonths: term, noticeMonths: notice }), today)
      if (term === 1) {
        // A 1-month term ended long ago: monthly cancellable from then on.
        expect(result.endDate).toBe(end)
        expect(result.cancellableBy).toBe(by)
        return
      }
      expect(result).toEqual({ endDate: end, cancellableBy: by })
    },
  )

  it('extends by the renewal period after the minimum term', () => {
    const extend = terms({
      startDate: '2024-09-01',
      minimumTermMonths: 24,
      noticeMonths: 3,
      renewal: 'extend',
      renewalMonths: 12,
    })
    expect(contractEnd(extend, '2026-05-31')).toEqual({
      endDate: '2026-08-31',
      cancellableBy: '2026-05-31',
    })
    expect(contractEnd(extend, '2026-06-01')).toEqual({
      endDate: '2027-08-31',
      cancellableBy: '2027-05-31',
    })
  })

  it('without minimum term ends every month', () => {
    expect(contractEnd(terms({ startDate: '2026-03-15' }), '2026-12-04')).toEqual({
      endDate: '2026-12-14',
      cancellableBy: '2026-12-14',
    })
  })

  it('handles a start on the 31st and leap years', () => {
    const result = contractEnd(
      terms({ startDate: '2026-01-31', minimumTermMonths: 25, noticeMonths: 1 }),
      '2027-12-01',
    )
    expect(result).toEqual({ endDate: '2028-02-28', cancellableBy: '2028-01-28' })
  })
})
