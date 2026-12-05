import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import {
  type ContractDetail,
  contractEnd,
  type ContractInput,
  type ContractLinkInput,
  type ContractReminder,
  contractInput,
  type ContractRow,
  type ContractRowArea,
  type ContractSuggestion,
  type ContractSummary,
  INTERVAL_MONTHS,
  monthlyEquivalentCents,
  nextPaymentDate,
} from '@finance/shared'
import { and, asc, eq, gte, inArray, isNotNull, lte, notInArray } from 'drizzle-orm'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import {
  account,
  category,
  contract,
  contractPaymentLink,
  contractSuggestionDismissal,
  insuranceContract,
  transaction,
} from '../../database/schema'
import {
  type LinkBooking,
  type LinkedPayment,
  linkedPayments,
  priceChange,
  reminderDue,
} from '../../domain/contract-links'
import { guessArea } from '../../domain/contract-area'
import { ratio } from '../../domain/money'
import {
  detectRecurring,
  isCurrentSeries,
  normalizeCounterparty,
  type RecurringBooking,
} from '../../domain/recurring'
import { addDays, todayIso } from '../../domain/period'
import { AccountAnalysisService } from '../account-analysis/account-analysis.service'

type ContractRecord = typeof contract.$inferSelect

/**
 * A contract with a real deadline: a minimum term or an automatic extension. A contract
 * that can be cancelled every month needs no reminder and is not "kündbar bald" (018 R8).
 */
const hasDeadline = (row: { minimumTermMonths: number | null; renewal: string }) =>
  row.minimumTermMonths !== null || row.renewal === 'extend'

/** Contracts of the owner plus insurance premiums as read-only rows (018 US3, R5). */
@Injectable()
export class ContractsService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly analysis: AccountAnalysisService,
  ) {}

  private status(row: { cancelledAt?: string | null; endDate: string | null }, today: string) {
    const ended = !!row.endDate && row.endDate < today
    return ('cancelledAt' in row ? !!row.cancelledAt && ended : ended) ? 'cancelled' : 'active'
  }

  toRow(row: ContractRecord, today: string, payments: readonly LinkedPayment[] = []): ContractRow {
    const status = this.status(row, today)
    const lastPaymentDate = payments.at(-1)?.date ?? null
    return {
      id: row.id,
      source: 'contract',
      insuranceId: null,
      insuranceType: null,
      name: row.name,
      counterparty: row.counterparty,
      area: row.area,
      categoryId: row.categoryId,
      amountCents: row.amountCents,
      direction: row.direction,
      interval: row.interval,
      accountId: row.accountId,
      startDate: row.startDate,
      minimumTermMonths: row.minimumTermMonths,
      noticeMonths: row.noticeMonths,
      renewal: row.renewal,
      renewalMonths: row.renewalMonths,
      contractNumber: row.contractNumber,
      note: row.note,
      reminderDays: row.reminderDays,
      cancelledAt: row.cancelledAt,
      endDate: row.endDate,
      status,
      monthlyCents: monthlyEquivalentCents(row.amountCents, row.interval),
      nextPaymentDate:
        status === 'cancelled'
          ? null
          : this.withinEnd(nextPaymentDate(row, lastPaymentDate, today), row.endDate),
      contractEnd: status === 'cancelled' || row.cancelledAt ? null : contractEnd(row, today),
      priceChange: priceChange(payments),
    }
  }

  private withinEnd(date: string, endDate: string | null): string | null {
    return endDate && date > endDate ? null : date
  }

  /** Insurance contracts as read-only rows in the area "Versicherungen" (FR-013). */
  insuranceRows(today: string): ContractRow[] {
    return this.db
      .select()
      .from(insuranceContract)
      .orderBy(asc(insuranceContract.provider))
      .all()
      .map((row) => {
        const status = this.status({ endDate: row.endDate }, today)
        return {
          id: `insurance:${row.id}`,
          source: 'insurance' as const,
          insuranceId: row.id,
          insuranceType: row.type,
          name: row.provider,
          counterparty: row.provider,
          area: 'insurance' as const,
          categoryId: row.linkedCategoryId,
          amountCents: row.premiumCents,
          direction: 'out' as const,
          interval: row.interval,
          accountId: null,
          startDate: row.startDate,
          minimumTermMonths: null,
          noticeMonths: 0,
          renewal: 'monthly' as const,
          renewalMonths: null,
          contractNumber: row.contractNumber,
          note: row.notes,
          reminderDays: 0,
          cancelledAt: null,
          endDate: row.endDate,
          status,
          monthlyCents: monthlyEquivalentCents(row.premiumCents, row.interval),
          nextPaymentDate:
            status === 'cancelled'
              ? null
              : this.withinEnd(nextPaymentDate(row, null, today), row.endDate),
          contractEnd: null,
          priceChange: null,
        }
      })
  }

  records(): ContractRecord[] {
    return this.db.select().from(contract).orderBy(asc(contract.name)).all()
  }

  /** Bookings of the bank accounts with a counterparty, from the earliest contract start on. */
  private bookings(records: readonly ContractRecord[], upTo: string): LinkBooking[] {
    const ids = this.analysis.bankAccounts().map((acc) => acc.id)
    if (records.length === 0 || ids.length === 0) return []
    const from = addDays(
      records.reduce(
        (min, row) => (row.startDate < min ? row.startDate : min),
        records[0]!.startDate,
      ),
      -7,
    )
    return this.db
      .select({
        id: transaction.id,
        date: transaction.bookingDate,
        amountCents: transaction.amountCents,
        counterparty: transaction.counterparty,
        accountId: transaction.accountId,
      })
      .from(transaction)
      .where(
        and(
          inArray(transaction.accountId, ids),
          gte(transaction.bookingDate, from),
          lte(transaction.bookingDate, upTo),
          isNotNull(transaction.counterparty),
        ),
      )
      .all()
  }

  /** Linked payments per contract id up to `upTo` (018 R6). */
  payments(records: readonly ContractRecord[], upTo = todayIso()): Map<string, LinkedPayment[]> {
    const bookings = this.bookings(records, upTo)
    const links = this.db.select().from(contractPaymentLink).all()
    const forced = this.forcedBookings(links.filter((link) => link.mode === 'linked'))
    return new Map(
      records.map((row) => {
        const overrides = new Map(
          links
            .filter((link) => link.contractId === row.id)
            .map((link) => [link.transactionId, link.mode]),
        )
        const pool = [
          ...bookings,
          ...forced.filter((booking) => overrides.get(booking.id) === 'linked'),
        ]
        const unique = [...new Map(pool.map((booking) => [booking.id, booking])).values()]
        return [row.id, linkedPayments(row, unique, overrides)]
      }),
    )
  }

  /** Bookings the owner linked by hand, also outside the automatic window. */
  private forcedBookings(links: readonly { transactionId: string }[]): LinkBooking[] {
    if (links.length === 0) return []
    return this.db
      .select({
        id: transaction.id,
        date: transaction.bookingDate,
        amountCents: transaction.amountCents,
        counterparty: transaction.counterparty,
        accountId: transaction.accountId,
      })
      .from(transaction)
      .where(
        inArray(
          transaction.id,
          links.map((link) => link.transactionId),
        ),
      )
      .all()
  }

  /** Contract rows with links applied, plus insurance rows. */
  rows(today = todayIso()): ContractRow[] {
    const records = this.records()
    const payments = this.payments(records, today)
    return [
      ...records.map((row) => this.toRow(row, today, payments.get(row.id))),
      ...this.insuranceRows(today),
    ]
  }

  list(status: 'active' | 'cancelled', today = todayIso()): ContractRow[] {
    return this.rows(today).filter((row) => row.status === status)
  }

  get(id: string, today = todayIso()): ContractRow {
    const record = this.record(id)
    return this.toRow(record, today, this.payments([record]).get(id))
  }

  detail(id: string, today = todayIso()): ContractDetail {
    const record = this.record(id)
    const payments = this.payments([record]).get(id) ?? []
    return {
      ...this.toRow(record, today, payments),
      payments: [...payments].reverse().map((payment) => ({
        transactionId: payment.id,
        date: payment.date,
        amountCents: payment.amountCents,
        counterparty: payment.counterparty,
        mode: payment.mode,
      })),
    }
  }

  /** Stores the owner's correction of one payment link. */
  setLink(id: string, input: ContractLinkInput): void {
    this.record(id)
    const tx = this.db
      .select({ id: transaction.id })
      .from(transaction)
      .where(eq(transaction.id, input.transactionId))
      .get()
    if (!tx) throw new NotFoundException('Buchung nicht gefunden')
    this.db
      .insert(contractPaymentLink)
      .values({ contractId: id, transactionId: input.transactionId, mode: input.mode })
      .onConflictDoUpdate({
        target: [contractPaymentLink.contractId, contractPaymentLink.transactionId],
        set: { mode: input.mode },
      })
      .run()
  }

  clearLink(id: string, transactionId: string): void {
    this.record(id)
    this.db
      .delete(contractPaymentLink)
      .where(
        and(
          eq(contractPaymentLink.contractId, id),
          eq(contractPaymentLink.transactionId, transactionId),
        ),
      )
      .run()
  }

  /** Contracts whose last day to cancel is near (018 R8). */
  reminders(today = todayIso()): ContractReminder[] {
    return this.records().flatMap((record) => {
      const row = this.toRow(record, today)
      if (row.status !== 'active' || !row.contractEnd || !hasDeadline(record)) return []
      const { endDate, cancellableBy } = row.contractEnd
      return reminderDue(cancellableBy, record.reminderDays, record.reminderDismissedFor, today)
        ? [{ contractId: record.id, name: record.name, endDate, cancellableBy }]
        : []
    })
  }

  dismissReminder(id: string, today = todayIso()): void {
    const row = this.toRow(this.record(id), today)
    if (!row.contractEnd) return
    this.db
      .update(contract)
      .set({ reminderDismissedFor: row.contractEnd.cancellableBy })
      .where(eq(contract.id, id))
      .run()
  }

  record(id: string): ContractRecord {
    const row = this.db.select().from(contract).where(eq(contract.id, id)).get()
    if (!row) throw new NotFoundException('Vertrag nicht gefunden')
    return row
  }

  private check(input: ContractInput): void {
    if (input.categoryId) {
      const found = this.db.select().from(category).where(eq(category.id, input.categoryId)).get()
      if (!found) throw new BadRequestException('Kategorie nicht gefunden')
    }
    if (input.accountId) {
      const found = this.db.select().from(account).where(eq(account.id, input.accountId)).get()
      if (!found) throw new BadRequestException('Konto nicht gefunden')
    }
  }

  private values(input: ContractInput) {
    return {
      name: input.name,
      counterparty: input.counterparty,
      area: input.area,
      categoryId: input.categoryId ?? null,
      amountCents: input.amountCents,
      direction: input.direction,
      interval: input.interval,
      accountId: input.accountId ?? null,
      startDate: input.startDate,
      minimumTermMonths: input.minimumTermMonths ?? null,
      noticeMonths: input.noticeMonths,
      renewal: input.renewal,
      renewalMonths: input.renewalMonths ?? null,
      contractNumber: input.contractNumber || null,
      note: input.note || null,
      reminderDays: input.reminderDays,
    }
  }

  create(input: ContractInput, today = todayIso()): ContractRow {
    this.check(input)
    return this.toRow(this.db.insert(contract).values(this.values(input)).returning().get(), today)
  }

  /** Merges the patch into the stored contract and validates the result as a whole. */
  update(id: string, patch: Record<string, unknown>, today = todayIso()): ContractRow {
    const current = this.record(id)
    const parsed = contractInput.safeParse({ ...this.values(current as ContractInput), ...patch })
    if (!parsed.success) throw new BadRequestException(parsed.error.issues)
    this.check(parsed.data)
    const row = this.db
      .update(contract)
      .set(this.values(parsed.data))
      .where(eq(contract.id, id))
      .returning()
      .get()
    return this.toRow(row, today)
  }

  cancel(id: string, endDate: string, today = todayIso()): ContractRow {
    const current = this.record(id)
    if (endDate < current.startDate)
      throw new BadRequestException('Ende muss nach dem Beginn liegen')
    const row = this.db
      .update(contract)
      .set({ cancelledAt: new Date().toISOString(), endDate })
      .where(eq(contract.id, id))
      .returning()
      .get()
    return this.toRow(row, today)
  }

  remove(id: string): void {
    this.record(id)
    this.db.delete(contract).where(eq(contract.id, id)).run()
  }

  /** Totals of active outgoing contracts and insurance premiums (SC-005). */
  summary(today = todayIso()): ContractSummary {
    const rows = this.list('active', today).filter((row) => row.direction === 'out')
    const monthly = rows.reduce((sum, row) => sum + row.monthlyCents, 0)
    const yearly = rows.reduce(
      (sum, row) => sum + row.amountCents * (12 / INTERVAL_MONTHS[row.interval]),
      0,
    )
    const months = this.analysis
      .flow({ range: '1y', accounts: undefined }, today)
      .months.filter((month) => !month.isCurrent)
    const income = months.reduce((sum, month) => sum + month.incomeCents, 0)
    const avgIncome = months.length > 0 ? Number(ratio(income, months.length, 0)) : 0
    const soon = addDays(today, 60)
    const byArea = new Map<ContractRowArea, number>()
    for (const row of rows) byArea.set(row.area, (byArea.get(row.area) ?? 0) + row.monthlyCents)
    return {
      monthlyCents: monthly,
      yearlyCents: yearly,
      incomeShare: ratio(monthly, avgIncome, 6),
      cancellableSoon: rows.filter(
        (row) => row.contractEnd && hasDeadline(row) && row.contractEnd.cancellableBy <= soon,
      ).length,
      byArea: [...byArea]
        .map(([area, monthlyCents]) => ({ area, monthlyCents }))
        .sort((a, b) => b.monthlyCents - a.monthlyCents),
    }
  }

  /**
   * Recurring bookings not yet covered by a contract or an insurance (018 R4, FR-011):
   * at least 3 in the same rhythm, amounts within ±10 %, still running, not dismissed.
   */
  suggestions(today = todayIso()): ContractSuggestion[] {
    const ids = this.analysis.bankAccounts().map((acc) => acc.id)
    if (ids.length === 0) return []
    const rows = this.db
      .select({
        date: transaction.bookingDate,
        amountCents: transaction.amountCents,
        counterparty: transaction.counterparty,
        categoryId: transaction.categoryId,
        accountId: transaction.accountId,
      })
      .from(transaction)
      .where(
        and(
          inArray(transaction.accountId, ids),
          gte(transaction.bookingDate, addDays(today, -800)),
          isNotNull(transaction.counterparty),
          notInArray(transaction.type, [
            'transfer',
            'buy',
            'sell',
            'split',
            'deposit',
            'withdrawal',
          ]),
        ),
      )
      .all()
    const covered = [
      ...this.records().map((row) => row.counterparty),
      ...this.db
        .select({ provider: insuranceContract.provider })
        .from(insuranceContract)
        .all()
        .map((row) => row.provider),
    ]
      .map(normalizeCounterparty)
      .filter(Boolean)
    const dismissed = new Set(
      this.db
        .select({ key: contractSuggestionDismissal.key })
        .from(contractSuggestionDismissal)
        .all()
        .map((row) => row.key),
    )
    const categories = this.analysis.categories()
    const path = (id: string | null) => {
      const item = id ? categories.get(id) : undefined
      if (!item) return null
      const parent = item.parentId ? categories.get(item.parentId) : undefined
      return parent ? `${parent.name} › ${item.name}` : item.name
    }
    const bookings: RecurringBooking[] = rows
    const series = [
      ...detectRecurring(bookings, { minCount: 3, direction: 'out' }),
      ...detectRecurring(bookings, { minCount: 3, direction: 'in' }),
    ]
    return series
      .filter((item) => isCurrentSeries(item, today) && !dismissed.has(item.key))
      .filter(
        (item) =>
          !covered.some((name) => name.includes(item.normalized) || item.normalized.includes(name)),
      )
      .map((item) => {
        const latest = rows.findLast(
          (row) =>
            row.date === item.lastDate &&
            row.counterparty &&
            normalizeCounterparty(row.counterparty) === item.normalized,
        )
        return {
          key: item.key,
          counterparty: item.counterparty,
          direction: item.direction,
          interval: item.interval,
          amountCents: item.amountCents,
          count: item.count,
          firstDate: item.firstDate,
          lastDate: item.lastDate,
          area: guessArea(path(latest?.categoryId ?? null), item.counterparty),
          categoryId: latest?.categoryId ?? null,
          accountId: latest?.accountId ?? null,
        }
      })
  }

  dismissSuggestion(key: string): void {
    this.db.insert(contractSuggestionDismissal).values({ key }).onConflictDoNothing().run()
  }
}
