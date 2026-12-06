import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common'
import {
  addMonthsClamped,
  type AnalysisForecast,
  type AnalysisReview,
  type AnalysisReviewQuery,
  type ContractRow,
  type ExpectedAmountDto,
  type ExpectedAmountInput,
  type ForecastQuery,
  INTERVAL_MONTHS,
  type PeriodBounds,
  periodBounds,
  type PremiumInterval,
  type ReviewMonth,
  shiftPeriod,
} from '@finance/shared'
import { asc, eq } from 'drizzle-orm'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import { expectedAmount } from '../../database/schema'
import type { CategoryInfo } from '../../domain/cashflow'
import { relevant } from '../../domain/cashflow'
import { matchesContract } from '../../domain/contract-links'
import {
  daysInclusive,
  type ForecastActual,
  type ForecastEvent,
  forecastPeriod,
  variableRate,
} from '../../domain/forecast'
import { addDays, addMonths, lastPeriods, todayIso } from '../../domain/period'
import { detectRecurring, isCurrentSeries, normalizeCounterparty } from '../../domain/recurring'
import {
  type AnalysisBooking,
  AccountAnalysisService,
} from '../account-analysis/account-analysis.service'
import { OverviewService } from '../overview/overview.service'
import { SettingsService } from '../settings/settings.service'
import { ContractsService } from './contracts.service'

/** How long an overdue regular payment is still expected (it may just be late). */
const OVERDUE_DAYS = 10

type Kind = ForecastActual['kind']

/** Prognose and the owner's one-off expected amounts (018 US4, R7). */
@Injectable()
export class ForecastService implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly analysis: AccountAnalysisService,
    private readonly contracts: ContractsService,
    private readonly overview: OverviewService,
    private readonly settings: SettingsService,
  ) {}

  onModuleInit(): void {
    this.analysis.monthEnd = (accounts, today) =>
      this.forecast({ accounts, scope: 'month' }, today).expectedBalanceCents
  }

  // --- expected amounts -------------------------------------------------------------------

  private toDto(row: typeof expectedAmount.$inferSelect): ExpectedAmountDto {
    return {
      id: row.id,
      label: row.label,
      amountCents: row.amountCents,
      direction: row.direction,
      date: row.date,
      accountId: row.accountId,
    }
  }

  /** Amounts still expected: no matching booking yet and at most 7 days past their date. */
  activeAmounts(today = todayIso()): ExpectedAmountDto[] {
    const rows = this.db.select().from(expectedAmount).orderBy(asc(expectedAmount.date)).all()
    if (rows.length === 0) return []
    const ids = this.analysis.bankAccounts().map((acc) => acc.id)
    const earliest = rows.reduce((min, row) => (row.date < min ? row.date : min), rows[0]!.date)
    const bookings = this.analysis.bookings(ids, addDays(earliest, -7), today)
    return rows
      .filter((row) => today <= addDays(row.date, 7))
      .filter(
        (row) =>
          !bookings.some(
            (tx) =>
              (row.direction === 'in') === tx.amountCents > 0 &&
              Math.abs(Math.abs(tx.amountCents) - row.amountCents) <= row.amountCents * 0.1 &&
              tx.bookingDate >= addDays(row.date, -7) &&
              tx.bookingDate <= addDays(row.date, 7) &&
              (!row.accountId || tx.accountId === row.accountId),
          ),
      )
      .map((row) => this.toDto(row))
  }

  createAmount(input: ExpectedAmountInput): ExpectedAmountDto {
    return this.toDto(
      this.db
        .insert(expectedAmount)
        .values({ ...input, accountId: input.accountId ?? null })
        .returning()
        .get(),
    )
  }

  updateAmount(id: string, patch: Partial<ExpectedAmountInput>): ExpectedAmountDto {
    const row = this.db
      .update(expectedAmount)
      .set(patch)
      .where(eq(expectedAmount.id, id))
      .returning()
      .get()
    if (!row) throw new NotFoundException('Erwarteter Betrag nicht gefunden')
    return this.toDto(row)
  }

  removeAmount(id: string): void {
    const row = this.db.select().from(expectedAmount).where(eq(expectedAmount.id, id)).get()
    if (!row) throw new NotFoundException('Erwarteter Betrag nicht gefunden')
    this.db.delete(expectedAmount).where(eq(expectedAmount.id, id)).run()
  }

  // --- forecast ---------------------------------------------------------------------------

  /** Dates of a rhythm after `after` up to `to`, stepping from `anchor` by the interval. */
  private occurrences(
    anchor: string,
    interval: PremiumInterval,
    after: string,
    to: string,
  ): string[] {
    const step = INTERVAL_MONTHS[interval]
    const dates: string[] = []
    for (let k = 0; k < 1000; k++) {
      const date = addMonthsClamped(anchor, k * step)
      if (date > to) break
      if (date > after) dates.push(date)
    }
    return dates
  }

  /**
   * Expected dates of a rhythm whose next date is `next`: an overdue one (up to 10 days)
   * counts tomorrow, the following ones on their dates up to `to`. A projection of the next
   * period (019 R5) has no overdue rule: a late payment belongs to the current period.
   */
  private upcoming(
    next: string | null,
    interval: PremiumInterval,
    today: string,
    to: string,
    lateCounts = true,
  ): string[] {
    if (!next) return []
    const tomorrow = addDays(today, 1)
    const overdue =
      lateCounts && next <= today && next >= addDays(today, -OVERDUE_DAYS) ? [tomorrow] : []
    return [...overdue, ...this.occurrences(next, interval, today, to)]
  }

  /** Classifies a booking: income source, contract, fixed (insurance), saving or variable. */
  private classify(
    tx: AnalysisBooking,
    categories: ReadonlyMap<string, CategoryInfo>,
    linked: ReadonlyMap<string, ContractRow>,
    insurance: readonly ContractRow[],
  ): ForecastActual | null {
    const base = { date: tx.bookingDate, amountCents: Math.abs(tx.amountCents) }
    if (tx.toDepot) {
      return tx.amountCents < 0 ? { ...base, key: 'saving', label: 'saving', kind: 'saving' } : null
    }
    if (!relevant(tx)) return null
    const contract = linked.get(tx.id)
    if (contract) {
      return contract.direction === 'in'
        ? { ...base, key: `contract:${contract.id}`, label: contract.name, kind: 'income' }
        : { ...base, key: 'fixed', label: 'fixed', kind: 'fixed' }
    }
    if (tx.amountCents >= 0) {
      const name = tx.counterparty ?? ''
      return {
        ...base,
        key: `income:${normalizeCounterparty(name) || 'other'}`,
        label: name || 'income',
        kind: 'income',
      }
    }
    if (tx.categoryId && categories.get(tx.categoryId)?.kind === 'savings')
      return { ...base, key: 'saving', label: 'saving', kind: 'saving' }
    const booking = {
      id: tx.id,
      date: tx.bookingDate,
      amountCents: tx.amountCents,
      counterparty: tx.counterparty,
      accountId: tx.accountId,
    }
    if (insurance.some((row) => matchesContract({ ...row, accountId: null }, booking)))
      return { ...base, key: 'fixed', label: 'fixed', kind: 'fixed' }
    return { ...base, key: 'variable', label: 'variable', kind: 'variable' }
  }

  /**
   * Prognose of the period containing `today` (018 US4), or – with `from` – of the next
   * period as a projection (019 R5). `period` forces the period while `today` is a past date
   * ("as of", 019 R4); bookings and payment links are then read only up to `today`.
   */
  forecast(query: ForecastQuery, today = todayIso(), period?: PeriodBounds): AnalysisForecast {
    const startDay = this.analysis.startDay()
    const current = periodBounds(query.scope, today, startDay)
    if (!period && query.from && query.from !== current.from) {
      const next = shiftPeriod(query.scope, today, 1, startDay)
      if (query.from !== next.from)
        throw new BadRequestException('Nur der aktuelle oder der nächste Zeitraum')
      const base = this.compute(query, today, current, null)
      return this.compute(query, today, next, { balanceCents: base.expectedBalanceCents })
    }
    return this.compute(query, today, period ?? current, null)
  }

  /**
   * Past period (019 R4): the actual result (the forecast with today = the period's last day,
   * so everything is actual) next to the forecast "as of day 5" – computed exactly as on that
   * day, with bookings and payment links up to that day. Contracts and expected amounts are
   * read as stored now. A year compares month by month.
   */
  review(query: AnalysisReviewQuery, today = todayIso()): AnalysisReview {
    const startDay = this.analysis.startDay()
    const period = periodBounds(query.scope, query.from, startDay)
    if (period.to >= today) throw new BadRequestException('Der Zeitraum ist noch nicht vorbei')
    const ids = this.analysis.bankAccounts(query.accounts).map((acc) => acc.id)
    const first = this.analysis.firstBookingDate(ids)
    const monthQuery = { accounts: query.accounts, scope: 'month' as const }
    const compare = (month: PeriodBounds) => {
      const actual = this.forecast(monthQuery, month.to, month)
      const asOfDate = addDays(month.from, 4)
      // Without bookings from the month's start on there is nothing to forecast from.
      const asOf =
        first !== null && first <= month.from ? this.forecast(monthQuery, asOfDate, month) : null
      const range = asOf?.rangeCents
      const inRange = range
        ? range.low <= actual.expectedBalanceCents && actual.expectedBalanceCents <= range.high
        : null
      return { actual, asOf, asOfDate: asOf ? asOfDate : null, inRange }
    }
    if (query.scope === 'month') {
      const result = compare(period)
      return {
        scope: 'month',
        from: period.from,
        to: period.to,
        label: period.label,
        ...result,
        reason: result.asOf ? null : 'no-data',
        months: [],
      }
    }
    const months: ReviewMonth[] = []
    for (let bounds = periodBounds('month', period.from, startDay); bounds.from <= period.to;) {
      const { actual, asOf, inRange } = compare(bounds)
      months.push({
        label: bounds.label,
        from: bounds.from,
        to: bounds.to,
        expectedSurplusCents: asOf ? asOf.surplusCents.total : null,
        actualSurplusCents: actual.surplusCents.total,
        expectedBalanceCents: asOf ? asOf.expectedBalanceCents : null,
        actualBalanceCents: actual.expectedBalanceCents,
        inRange,
      })
      bounds = shiftPeriod('month', bounds.to, 1, startDay)
    }
    return {
      scope: 'year',
      from: period.from,
      to: period.to,
      label: period.label,
      actual: this.forecast({ accounts: query.accounts, scope: 'year' }, period.to, period),
      asOf: null,
      asOfDate: null,
      inRange: null,
      reason: months.some((month) => month.expectedBalanceCents !== null) ? null : 'no-data',
      months,
    }
  }

  private compute(
    query: ForecastQuery,
    today: string,
    period: PeriodBounds,
    projection: { balanceCents: number } | null,
  ): AnalysisForecast {
    const startDay = this.analysis.startDay()
    const accounts = this.analysis.bankAccounts(query.accounts)
    const ids = accounts.map((acc) => acc.id)
    const month = periodBounds('month', today, startDay)
    /** The day the forecast starts from: today, or the last day before the projected period. */
    const start = projection ? addDays(period.from, -1) : today
    const late = !projection
    /** Average from the last 3 complete months, range from the last 12 (018 R7). */
    const basis = lastPeriods('month', addDays(month.from, -1), 12, startDay)
    const categories = this.analysis.categories()

    // Contracts, insurance and their linked bookings.
    const rows = this.contracts.rows(today).filter((row) => row.status === 'active')
    const records = this.contracts.records()
    const links = this.contracts.payments(records, today)
    const byId = new Map(rows.map((row) => [row.id, row]))
    const linked = new Map<string, ContractRow>()
    for (const [id, payments] of links) {
      const row = byId.get(id)
      if (row) for (const payment of payments) linked.set(payment.id, row)
    }
    const insurance = rows.filter((row) => row.source === 'insurance')

    const historyFrom = addMonths(month.from, -15)
    const bookings = this.analysis.bookings(
      ids,
      historyFrom < basis[0]!.from ? historyFrom : basis[0]!.from,
      today,
    )
    const classified = bookings.map((tx) => ({
      tx,
      item: this.classify(tx, categories, linked, insurance),
    }))

    const actual = projection
      ? []
      : classified
          .filter(
            ({ tx, item }) => item && tx.bookingDate >= period.from && tx.bookingDate <= today,
          )
          .map(({ item }) => item!)

    // Variable spending per day of the last 3 complete months (with bookings).
    const first = bookings.reduce<string | null>(
      (min, tx) => (!min || tx.bookingDate < min ? tx.bookingDate : min),
      null,
    )
    const periodsVariable = basis
      .filter((bounds) => first !== null && bounds.to >= first)
      .map((bounds) => ({
        variableCents: classified
          .filter(
            ({ tx, item }) =>
              item?.kind === 'variable' &&
              tx.bookingDate >= bounds.from &&
              tx.bookingDate <= bounds.to,
          )
          .reduce((sum, { item }) => sum + item!.amountCents, 0),
        days: daysInclusive(first! > bounds.from ? first! : bounds.from, bounds.to),
      }))
    const recent = variableRate(periodsVariable.slice(-3))
    const wide = variableRate(periodsVariable)
    const variable =
      recent && wide
        ? { ...recent, low: Math.min(recent.low, wide.low), high: Math.max(recent.high, wide.high) }
        : null

    // Expected events.
    const expected: ForecastEvent[] = []
    const push = (key: string, label: string, kind: Kind, dates: string[], amountCents: number) => {
      for (const date of dates) expected.push({ key, label, kind, date, amountCents })
    }
    const scoped = (row: ContractRow) => !row.accountId || ids.includes(row.accountId)
    for (const row of rows.filter(scoped)) {
      const dates = this.upcoming(row.nextPaymentDate, row.interval, start, period.to, late)
      if (row.direction === 'in')
        push(`contract:${row.id}`, row.name, 'income', dates, row.amountCents)
      else push('fixed', 'fixed', 'fixed', dates, row.amountCents)
    }
    const incomeContracts = rows
      .filter((row) => row.direction === 'in')
      .map((row) => normalizeCounterparty(row.counterparty))
    const asRecurring = (list: readonly AnalysisBooking[]) =>
      list.map((tx) => ({
        date: tx.bookingDate,
        amountCents: tx.amountCents,
        counterparty: tx.counterparty,
      }))
    const recurring = asRecurring(bookings.filter((tx) => !tx.toDepot && relevant(tx)))
    for (const series of detectRecurring(recurring, { minCount: 3, direction: 'in' })) {
      if (!isCurrentSeries(series, today) || incomeContracts.includes(series.normalized)) continue
      const next = addMonthsClamped(series.lastDate, INTERVAL_MONTHS[series.interval])
      push(
        `income:${series.normalized}`,
        series.counterparty,
        'income',
        this.upcoming(next, series.interval, start, period.to, late),
        series.amountCents,
      )
    }
    const depotOut = asRecurring(bookings.filter((tx) => tx.toDepot && tx.amountCents < 0))
    for (const series of detectRecurring(depotOut, { minCount: 3, direction: 'out' })) {
      if (!isCurrentSeries(series, today)) continue
      const next = addMonthsClamped(series.lastDate, INTERVAL_MONTHS[series.interval])
      push(
        'saving',
        'saving',
        'saving',
        this.upcoming(next, series.interval, start, period.to, late),
        series.amountCents,
      )
    }
    for (const amount of this.activeAmounts(today)) {
      if (amount.accountId && !ids.includes(amount.accountId)) continue
      if (amount.date > period.to) continue
      if (amount.date < (projection ? period.from : addDays(period.from, -7))) continue
      const date = amount.date > start ? amount.date : addDays(start, 1)
      push(
        `expected:${amount.id}`,
        amount.label,
        amount.direction === 'in' ? 'income' : 'fixed',
        [date],
        amount.amountCents,
      )
    }

    // Actual balance course of the period (none for a projection).
    const totals = new Map<string, number>()
    for (const acc of projection ? [] : accounts) {
      for (const point of this.overview.dailyTotals([{ id: acc.id, type: acc.type }], {
        from: period.from,
        to: today,
      }))
        totals.set(point.date, (totals.get(point.date) ?? 0) + point.valueCents)
    }
    const actualCourse = [...totals].map(([date, balanceCents]) => ({ date, balanceCents }))
    const balanceToday =
      projection?.balanceCents ??
      actualCourse.at(-1)?.balanceCents ??
      accounts.reduce((sum, acc) => sum + acc.balanceCents, 0)

    const result = forecastPeriod({
      today: start,
      from: period.from,
      to: period.to,
      balanceTodayCents: balanceToday,
      actual,
      expected: expected.filter((event) => event.date <= period.to),
      variable,
      limitCents: this.settings.get().forecastLowerLimitCents,
      actualCourse,
    })
    return {
      scope: query.scope,
      mode: projection ? 'next' : 'current',
      from: period.from,
      to: period.to,
      label: period.label,
      today: start,
      ...result,
    }
  }
}
