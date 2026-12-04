import { and, eq, isNull } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { seedDefaults } from '../../src/database/seed'
import {
  account,
  category,
  contract,
  contractPaymentLink,
  contractSuggestionDismissal,
  expectedAmount,
  institution,
  transaction,
} from '../../src/database/schema'
import { createTestDb } from '../helpers/test-db'

const base = {
  name: 'Mobilfunk',
  counterparty: 'Mobilfunk GmbH',
  area: 'telecom' as const,
  amountCents: 1499,
  interval: 'monthly' as const,
  startDate: '2025-02-01',
}

describe('feature 018 schema (migration 0016)', () => {
  it('stores a contract with its defaults', () => {
    const db = createTestDb()
    const row = db.insert(contract).values(base).returning().get()
    expect(row).toMatchObject({
      direction: 'out',
      noticeMonths: 0,
      renewal: 'monthly',
      renewalMonths: null,
      reminderDays: 14,
      cancelledAt: null,
    })
  })

  it.each([
    [{ name: '' }, /contract_name_len/],
    [{ name: 'x'.repeat(81) }, /contract_name_len/],
    [{ counterparty: 'x'.repeat(201) }, /contract_counterparty_len/],
    [{ area: 'insurance' }, /contract_area/],
    [{ amountCents: 0 }, /contract_amount_positive/],
    [{ direction: 'both' }, /contract_direction/],
    [{ minimumTermMonths: 0 }, /contract_minimum_term/],
    [{ minimumTermMonths: 121 }, /contract_minimum_term/],
    [{ noticeMonths: 25 }, /contract_notice/],
    [{ renewal: 'extend' }, /contract_renewal_months/],
    [{ renewal: 'extend', renewalMonths: 61 }, /contract_renewal_months/],
    [{ renewalMonths: 12 }, /contract_renewal_months/],
    [{ contractNumber: 'x'.repeat(61) }, /contract_number_len/],
    [{ note: 'x'.repeat(2001) }, /contract_note_len/],
    [{ reminderDays: 91 }, /contract_reminder_days/],
    [{ cancelledAt: '2026-12-04T10:00:00.000Z' }, /contract_cancel_end/],
  ])('rejects an invalid contract %o', (patch, error) => {
    const db = createTestDb()
    expect(() =>
      db
        .insert(contract)
        .values({ ...base, ...(patch as object) } as typeof contract.$inferInsert)
        .run(),
    ).toThrow(error)
  })

  it('accepts an extending renewal and a cancelled contract with end date', () => {
    const db = createTestDb()
    db.insert(contract)
      .values({ ...base, renewal: 'extend', renewalMonths: 12 })
      .run()
    db.insert(contract)
      .values({ ...base, cancelledAt: '2026-12-04T10:00:00.000Z', endDate: '2027-01-31' })
      .run()
    expect(db.select().from(contract).all()).toHaveLength(2)
  })

  it('deletes payment links with their contract or booking', () => {
    const db = createTestDb()
    const bank = db.insert(institution).values({ name: 'Bank' }).returning().get()
    const giro = db
      .insert(account)
      .values({ institutionId: bank.id, name: 'Giro', type: 'checking' })
      .returning()
      .get()
    const tx = db
      .insert(transaction)
      .values({
        accountId: giro.id,
        bookingDate: '2026-11-15',
        amountCents: -1499,
        type: 'expense',
        source: 'manual',
        fingerprint: 'f1',
      })
      .returning()
      .get()
    const row = db.insert(contract).values(base).returning().get()
    db.insert(contractPaymentLink)
      .values({ contractId: row.id, transactionId: tx.id, mode: 'linked' })
      .run()
    expect(() =>
      db
        .insert(contractPaymentLink)
        .values({ contractId: row.id, transactionId: tx.id, mode: 'auto' as 'linked' })
        .run(),
    ).toThrow()
    db.delete(contract).where(eq(contract.id, row.id)).run()
    expect(db.select().from(contractPaymentLink).all()).toHaveLength(0)
  })

  it('stores dismissals and expected amounts with their checks', () => {
    const db = createTestDb()
    db.insert(contractSuggestionDismissal).values({ key: 'musikabo|out|monthly' }).run()
    expect(() => db.insert(contractSuggestionDismissal).values({ key: '' }).run()).toThrow(
      /contract_dismissal_key_len/,
    )
    const amount = db
      .insert(expectedAmount)
      .values({ label: 'Weihnachtsgeld', amountCents: 8000, direction: 'in', date: '2026-12-24' })
      .returning()
      .get()
    expect(amount.accountId).toBeNull()
    expect(() =>
      db
        .insert(expectedAmount)
        .values({ label: '', amountCents: 1, direction: 'in', date: '2026-12-24' })
        .run(),
    ).toThrow(/expected_label_len/)
    expect(() =>
      db
        .insert(expectedAmount)
        .values({ label: 'x', amountCents: 0, direction: 'in', date: '2026-12-24' })
        .run(),
    ).toThrow(/expected_amount_positive/)
  })

  it('adds the interest categories once, also on an existing install', () => {
    const db = createTestDb()
    seedDefaults(db)
    seedDefaults(db)
    const sub = (main: string, name: string) => {
      const parent = db
        .select()
        .from(category)
        .where(and(eq(category.name, main), isNull(category.parentId)))
        .get()
      return db
        .select()
        .from(category)
        .where(and(eq(category.name, name), eq(category.parentId, parent!.id)))
        .all()
    }
    expect(sub('Einnahmen', 'Zinsen')).toHaveLength(1)
    expect(sub('Einnahmen', 'Zinsen')[0]?.kind).toBe('income')
    expect(sub('Bank und Kredit', 'Kreditzinsen')).toHaveLength(1)
    expect(sub('Bank und Kredit', 'Kreditzinsen')[0]?.kind).toBe('expense')
  })
})
