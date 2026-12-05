import { describe, expect, it } from 'vitest'
import {
  type LinkBooking,
  linkedPayments,
  matchesContract,
  priceChange,
  reminderDue,
} from '../../src/domain/contract-links'

const contract = {
  counterparty: 'Mobilfunk GmbH',
  accountId: null,
  direction: 'out' as const,
  amountCents: 1499,
  startDate: '2026-02-01',
}
const booking = (
  id: string,
  date: string,
  amountCents: number,
  patch: Partial<LinkBooking> = {},
): LinkBooking => ({
  id,
  date,
  amountCents,
  counterparty: 'MOBILFUNK GMBH',
  accountId: 'g1',
  ...patch,
})

describe('contract links (018 T013)', () => {
  it('matches counterparty, direction, account, start and amount', () => {
    expect(matchesContract(contract, booking('a', '2026-03-15', -1499))).toBe(true)
    expect(matchesContract(contract, booking('a', '2026-03-15', -1799))).toBe(true)
    expect(matchesContract(contract, booking('a', '2026-03-15', -1999))).toBe(false)
    expect(matchesContract(contract, booking('a', '2026-03-15', 1499))).toBe(false)
    expect(matchesContract(contract, booking('a', '2026-01-20', -1499))).toBe(false)
    expect(matchesContract(contract, booking('a', '2026-01-26', -1499))).toBe(true)
    expect(
      matchesContract({ ...contract, accountId: 'other' }, booking('a', '2026-03-15', -1499)),
    ).toBe(false)
    expect(
      matchesContract(
        contract,
        booking('a', '2026-03-15', -1499, { counterparty: 'Mobilfunk GmbH sagt danke' }),
      ),
    ).toBe(true)
    expect(
      matchesContract(
        contract,
        booking('a', '2026-03-15', -1699, { counterparty: 'Mobilfunk GmbH sagt danke' }),
      ),
    ).toBe(false)
    expect(
      matchesContract(contract, booking('a', '2026-03-15', -1499, { counterparty: 'Supermarkt' })),
    ).toBe(false)
  })

  it('applies the owner overrides and sorts oldest first', () => {
    const list = linkedPayments(
      contract,
      [
        booking('b', '2026-04-15', -1499),
        booking('a', '2026-03-15', -1499),
        booking('c', '2026-05-15', -4200, { counterparty: 'Shop' }),
      ],
      new Map([
        ['b', 'unlinked'],
        ['c', 'linked'],
      ]),
    )
    expect(list.map((item) => [item.id, item.mode])).toEqual([
      ['a', 'auto'],
      ['c', 'linked'],
    ])
  })

  it('finds the latest price change', () => {
    const list = linkedPayments(
      contract,
      [
        booking('a', '2026-08-15', -1299),
        booking('b', '2026-09-15', -1299),
        booking('c', '2026-10-15', -1499),
        booking('d', '2026-11-15', -1499),
      ],
      new Map(),
    )
    expect(priceChange(list)).toEqual({ fromCents: 1299, toCents: 1499, date: '2026-10-15' })
    expect(priceChange(list.slice(2))).toBeNull()
  })

  it('reminds within the lead time unless dismissed for that date', () => {
    expect(reminderDue('2026-12-31', 14, null, '2026-12-16')).toBe(false)
    expect(reminderDue('2026-12-31', 14, null, '2026-12-17')).toBe(true)
    expect(reminderDue('2026-12-31', 14, null, '2026-12-31')).toBe(true)
    expect(reminderDue('2026-12-31', 14, null, '2027-01-01')).toBe(false)
    expect(reminderDue('2026-12-31', 14, '2026-12-31', '2026-12-20')).toBe(false)
    expect(reminderDue('2027-01-31', 14, '2026-12-31', '2027-01-20')).toBe(true)
  })
})
