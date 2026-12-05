import { Inject, Injectable } from '@nestjs/common'
import {
  type AnalysisCounterparties,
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
  counterparties,
  kpis,
  markDepotTransfers,
  monthRows,
} from '../../domain/account-analysis'
import type { CategoryInfo } from '../../domain/cashflow'
import { addMonths, lastPeriods, periodBounds, todayIso } from '../../domain/period'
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

  overviewData(query: AnalysisQuery, today = todayIso()): AnalysisOverview {
    const accounts = this.bankAccounts(query.accounts)
    const ids = accounts.map((acc) => acc.id)
    const from = this.rangeFrom(query.range, ids, today)
    const byAccount = new Map(
      accounts.map((acc) => [
        acc.id,
        this.overview.dailyTotals([{ id: acc.id, type: acc.type }], { from, to: today }),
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
    const periods = this.months(from, today)
    const txs = this.bookings(ids, addMonths(periods[0]!.from, -12), today)
    const rows = monthRows(txs, this.categories(), periods, today, this.startDay())
    return {
      accounts: balances,
      totalCents,
      changeCents: history.length > 0 ? totalCents - history[0]!.totalCents : 0,
      ...kpis(rows, this.firstBookingDate(ids), totalCents),
      expectedMonthEndCents: this.monthEnd ? this.monthEnd(query.accounts, today) : null,
      history: downsample(history),
    }
  }

  /** Months of the range, oldest first, with prior-year changes (018 US2). */
  flow(query: AnalysisQuery, today = todayIso()): AnalysisFlow {
    const ids = this.bankAccounts(query.accounts).map((acc) => acc.id)
    const periods = this.months(this.rangeFrom(query.range, ids, today), today)
    const txs = this.bookings(ids, addMonths(periods[0]!.from, -12), today)
    return { months: monthRows(txs, this.categories(), periods, today, this.startDay()) }
  }

  /** Payees and payers of the range (018 US6). */
  counterpartyData(query: AnalysisQuery, today = todayIso()): AnalysisCounterparties {
    const ids = this.bankAccounts(query.accounts).map((acc) => acc.id)
    const from = this.rangeFrom(query.range, ids, today)
    return { from, to: today, ...counterparties(this.bookings(ids, from, today)) }
  }
}
