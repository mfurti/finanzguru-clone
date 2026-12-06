import { Inject, Injectable } from '@nestjs/common'
import {
  type AnalysisCounterparties,
  type AnalysisInterest,
  type AnalysisFlow,
  type AnalysisOverview,
  type AnalysisQuery,
  type AnalysisRange,
  BANK_ACCOUNT_TYPES,
  type PeriodBounds,
} from '@finance/shared'
import { and, asc, inArray, min, sql } from 'drizzle-orm'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import { account, transaction } from '../../database/schema'
import {
  type AnalysisTx,
  budgetMonths,
  counterparties,
  kpis,
  markDepotTransfers,
  monthRows,
  periodSummary,
} from '../../domain/account-analysis'
import type { CategoryInfo } from '../../domain/cashflow'
import { addDays, addMonths, lastPeriods, periodBounds, todayIso } from '../../domain/period'
import { CashflowService } from '../cashflow/cashflow.service'
import { downsample, OverviewService } from '../overview/overview.service'
import { SettingsService } from '../settings/settings.service'

const BANK_TYPES: ReadonlySet<string> = new Set(BANK_ACCOUNT_TYPES)
const RANGE_MONTHS: Record<Exclude<AnalysisRange, 'max'>, number> = { '6m': 6, '1y': 12, '3y': 36 }

/** A booking of a bank account with its depot-transfer mark (R2). */
export type AnalysisBooking = AnalysisTx & {
  id: string
  accountId: string
  counterparty: string | null
  counterpartyIban: string | null
}

/** Expected balance at the end of the current month, set by the forecast (018 US4). */
export type MonthEndForecaster = (accounts: string[] | undefined, today: string) => number | null

export interface BankAccount {
  id: string
  name: string
  type: (typeof BANK_ACCOUNT_TYPES)[number]
  balanceCents: number
}

/** Data behind the Analyse tab (018 R1–R3, contracts/api.md). */
@Injectable()
export class AccountAnalysisService {
  /** Registered by the forecast service; avoids a module cycle (contracts → analysis). */
  monthEnd: MonthEndForecaster | null = null

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly overview: OverviewService,
    private readonly cashflow: CashflowService,
    private readonly settings: SettingsService,
  ) {}

  /** Selected bank accounts, or all visible ones; depots and broker cash are ignored (R1). */
  bankAccounts(ids?: readonly string[]): BankAccount[] {
    const refs = this.overview.resolveAccounts(ids).filter((ref) => BANK_TYPES.has(ref.type))
    if (refs.length === 0) return []
    return this.db
      .select({
        id: account.id,
        name: account.name,
        type: account.type,
        balanceCents: account.balanceCents,
      })
      .from(account)
      .where(
        inArray(
          account.id,
          refs.map((ref) => ref.id),
        ),
      )
      .orderBy(asc(account.sortOrder), asc(account.name))
      .all() as BankAccount[]
  }

  categories(): Map<string, CategoryInfo> {
    return this.cashflow.categories()
  }

  startDay(): number {
    return this.settings.get().budgetMonthStart
  }

  firstBookingDate(accountIds: readonly string[]): string | null {
    if (accountIds.length === 0) return null
    return (
      this.db
        .select({ first: min(transaction.bookingDate) })
        .from(transaction)
        .where(inArray(transaction.accountId, [...accountIds]))
        .get()?.first ?? null
    )
  }

  /** First day of the range; `max` starts at the selection's first booking. */
  rangeFrom(range: AnalysisRange, accountIds: readonly string[], today: string): string {
    if (range === 'max') return this.firstBookingDate(accountIds) ?? today
    return addMonths(today, -RANGE_MONTHS[range])
  }

  /** Budget periods (months) from the one containing `from` up to the current one. */
  months(from: string, today: string): PeriodBounds[] {
    const startDay = this.startDay()
    let count = 1
    const first = periodBounds('month', from, startDay)
    while (lastPeriods('month', today, count, startDay)[0]!.from > first.from) count++
    return lastPeriods('month', today, count, startDay)
  }

  /** Bookings of the bank accounts with depot transfers marked (R2). */
  bookings(accountIds: readonly string[], from: string, to: string): AnalysisBooking[] {
    if (accountIds.length === 0) return []
    const rows = this.db
      .select({
        id: transaction.id,
        accountId: transaction.accountId,
        bookingDate: transaction.bookingDate,
        amountCents: transaction.amountCents,
        type: transaction.type,
        categoryId: transaction.categoryId,
        counterparty: transaction.counterparty,
        counterpartyIban: transaction.counterpartyIban,
      })
      .from(transaction)
      .where(
        and(
          inArray(transaction.accountId, [...accountIds]),
          sql`${transaction.bookingDate} BETWEEN ${from} AND ${to}`,
        ),
      )
      .all()
    const depots = this.db
      .select({ name: account.name, iban: account.iban })
      .from(account)
      .where(inArray(account.type, ['depot', 'reference']))
      .all()
    return markDepotTransfers(rows, depots)
  }

  /**
   * Überblick (018 US1). With `from`/`to` (019 R3) the history, change and sums cover only
   * that period; the reserve keeps using the last 12 complete months, and the expected month
   * end is only given when the period contains today.
   */
  overviewData(query: AnalysisQuery, today = todayIso()): AnalysisOverview {
    const accounts = this.bankAccounts(query.accounts)
    const ids = accounts.map((acc) => acc.id)
    const selected = query.from && query.to ? { from: query.from, to: query.to } : null
    const end = selected && selected.to < today ? selected.to : today
    const from = selected ? addDays(selected.from, -1) : this.rangeFrom(query.range, ids, today)
    const firstBooking = this.firstBookingDate(ids)
    const empty = selected !== null && (firstBooking === null || end < firstBooking)
    const byAccount = new Map(
      accounts.map((acc) => [
        acc.id,
        this.overview.dailyTotals([{ id: acc.id, type: acc.type }], { from, to: end }),
      ]),
    )
    const days = byAccount.get(ids[0] ?? '')?.map((point) => point.date) ?? []
    const history = days.map((date, index) => {
      const values: Record<string, number> = {}
      let total = 0
      for (const [id, points] of byAccount) {
        const value = points[index]?.valueCents ?? 0
        values[id] = value
        total += value
      }
      return { date, totalCents: total, byAccount: values }
    })
    const balances = accounts.map((acc) => ({
      ...acc,
      balanceCents: byAccount.get(acc.id)?.at(-1)?.valueCents ?? acc.balanceCents,
    }))
    const totalCents = balances.reduce((sum, acc) => sum + acc.balanceCents, 0)
    // Key figures and reserve: the range, or the last 12 complete months in period mode.
    const periods = this.months(selected ? this.rangeFrom('1y', ids, today) : from, today)
    const txs = this.bookings(ids, addMonths(periods[0]!.from, -12), today)
    const categories = this.categories()
    const rows = monthRows(txs, categories, periods, today, this.startDay())
    const currentTotal = accounts.reduce((sum, acc) => sum + acc.balanceCents, 0)
    const contains = !selected || (selected.from <= today && today <= selected.to)
    let period: AnalysisOverview['period'] = null
    if (selected) {
      const periodTxs =
        selected.from < addMonths(periods[0]!.from, -12)
          ? this.bookings(ids, selected.from, end)
          : txs
      period = {
        from: selected.from,
        to: selected.to,
        ...periodSummary(
          periodTxs,
          categories,
          selected.from,
          end,
          budgetMonths(selected.from, selected.to, this.startDay()),
        ),
      }
    }
    const shown = selected ? history.slice(1) : history
    return {
      accounts: balances,
      totalCents,
      changeCents: history.length > 0 ? totalCents - history[0]!.totalCents : 0,
      ...kpis(rows, firstBooking, selected ? currentTotal : totalCents),
      expectedMonthEndCents:
        contains && this.monthEnd ? this.monthEnd(query.accounts, today) : null,
      period,
      history: empty ? [] : downsample(shown),
    }
  }

  /**
   * Months of the range, oldest first, with prior-year changes (018 US2). A selected period
   * `from` older than the range widens the months so that it is shown (019 FR-004).
   */
  flow(query: AnalysisQuery, today = todayIso()): AnalysisFlow {
    const ids = this.bankAccounts(query.accounts).map((acc) => acc.id)
    const rangeFrom = this.rangeFrom(query.range, ids, today)
    const start = query.from && query.from < rangeFrom ? query.from : rangeFrom
    const periods = this.months(start, today)
    const txs = this.bookings(ids, addMonths(periods[0]!.from, -12), today)
    return { months: monthRows(txs, this.categories(), periods, today, this.startDay()) }
  }

  /** Payees and payers of the range or of the selected period up to today (018 US6, 019 R3). */
  counterpartyData(query: AnalysisQuery, today = todayIso()): AnalysisCounterparties {
    const ids = this.bankAccounts(query.accounts).map((acc) => acc.id)
    const from = query.from && query.to ? query.from : this.rangeFrom(query.range, ids, today)
    const to = query.from && query.to && query.to < today ? query.to : today
    return { from, to, ...counterparties(this.bookings(ids, from, to)) }
  }

  /** A subcategory by name within its main category, or null (018 R14). */
  private subcategory(main: string, name: string): { id: string; name: string } | null {
    const categories = [...this.categories().values()]
    const parent = categories.find((item) => item.parentId === null && item.name === main)
    const child =
      parent && categories.find((item) => item.parentId === parent.id && item.name === name)
    return child ? { id: child.id, name: `${main} › ${name}` } : null
  }

  /**
   * Interest earned, account fees and overdraft/credit interest per year, and the accounts
   * with fees in the last 12 months (018 US7, R14). Amounts are positive.
   */
  interest(query: Pick<AnalysisQuery, 'accounts'>, today = todayIso()): AnalysisInterest {
    const accounts = this.bankAccounts(query.accounts)
    const ids = accounts.map((acc) => acc.id)
    const categories = {
      interest: this.subcategory('Einnahmen', 'Zinsen'),
      fees: this.subcategory('Bank und Kredit', 'Kontoführung'),
      creditInterest: this.subcategory('Bank und Kredit', 'Kreditzinsen'),
    }
    const wanted = Object.values(categories).flatMap((item) => (item ? [item.id] : []))
    const rows =
      ids.length === 0 || wanted.length === 0
        ? []
        : this.db
            .select({
              accountId: transaction.accountId,
              date: transaction.bookingDate,
              amountCents: transaction.amountCents,
              categoryId: transaction.categoryId,
            })
            .from(transaction)
            .where(
              and(inArray(transaction.accountId, ids), inArray(transaction.categoryId, wanted)),
            )
            .all()
    const years = new Map<number, { interest: number; fees: number; credit: number }>()
    const fees = new Map<string, number>()
    const yearAgo = addMonths(today, -12)
    for (const row of rows) {
      const year = Number(row.date.slice(0, 4))
      const entry = years.get(year) ?? { interest: 0, fees: 0, credit: 0 }
      if (row.categoryId === categories.interest?.id) entry.interest += row.amountCents
      if (row.categoryId === categories.fees?.id) {
        entry.fees -= row.amountCents
        if (row.date > yearAgo)
          fees.set(row.accountId, (fees.get(row.accountId) ?? 0) - row.amountCents)
      }
      if (row.categoryId === categories.creditInterest?.id) entry.credit -= row.amountCents
      years.set(year, entry)
    }
    return {
      categories,
      years: [...years]
        .sort(([a], [b]) => b - a)
        .map(([year, entry]) => ({
          year,
          interestCents: entry.interest,
          feesCents: entry.fees,
          creditInterestCents: entry.credit,
          netCents: entry.interest - entry.fees - entry.credit,
        })),
      feeAccounts: accounts
        .filter((acc) => (fees.get(acc.id) ?? 0) > 0)
        .map((acc) => ({ id: acc.id, name: acc.name, feesCents: fees.get(acc.id)! })),
    }
  }
}
