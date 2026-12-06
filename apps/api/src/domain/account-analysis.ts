/**
 * Analyse for the bank accounts (018 R1, R2): month rows and key figures from the bookings
 * of the selected bank accounts. It follows the budget's classification (`relevant()` and
 * savings categories from `cashflow.ts`) and adds one rule the budget does not need: a
 * transfer between a bank account and one of the owner's depots or broker cash accounts is
 * money saved (outflow) or taken out of savings (inflow), not a neutral transfer.
 */
import type { PeriodBounds } from '@finance/shared'
import { type CashflowTx, type CategoryInfo, relevant } from './cashflow'
import { ratio } from './money'
import { normalizeCounterparty } from './recurring'
import { periodBounds, shiftPeriod } from './period'

export { BANK_ACCOUNT_TYPES } from '@finance/shared'

export interface AnalysisTx extends CashflowTx {
  /** Transfer to/from one of the owner's depots or broker cash accounts. */
  toDepot?: boolean
}

export interface PeriodSums {
  incomeCents: number
  /** Positive: outflows that are neither transfers nor savings. */
  consumptionCents: number
  /** Positive: money put aside (savings categories, transfers to the depot); can be negative. */
  savedCents: number
  /** income − consumption − saved: what the bookings changed on the accounts. */
  saldoCents: number
  /** (income − consumption) ÷ income, 6 places; null without income. */
  savingsRate: string | null
}

export interface MonthRow extends PeriodSums {
  label: string
  from: string
  to: string
  /** Change against the same period one year earlier, 6 places; null without a base. */
  incomeChange: string | null
  consumptionChange: string | null
  isCurrent: boolean
}

function isSavings(tx: CashflowTx, categories: ReadonlyMap<string, CategoryInfo>): boolean {
  return !!tx.categoryId && categories.get(tx.categoryId)?.kind === 'savings'
}

/** Sums of the bookings dated `from`–`to` (inclusive). */
export function sumsBetween(
  txs: readonly AnalysisTx[],
  categories: ReadonlyMap<string, CategoryInfo>,
  from: string,
  to: string,
): PeriodSums {
  let income = 0
  let consumption = 0
  let saved = 0
  for (const tx of txs) {
    if (tx.bookingDate < from || tx.bookingDate > to) continue
    if (tx.toDepot) {
      saved -= tx.amountCents
      continue
    }
    if (!relevant(tx)) continue
    if (tx.amountCents >= 0) income += tx.amountCents
    else if (isSavings(tx, categories)) saved -= tx.amountCents
    else consumption -= tx.amountCents
  }
  return {
    incomeCents: income,
    consumptionCents: consumption,
    savedCents: saved,
    saldoCents: income - consumption - saved,
    savingsRate: ratio(income - consumption, income, 6),
  }
}

const change = (now: number, before: number) => ratio(now - before, before, 6)

/**
 * Budget months a period touches (019 R3): 1 for a month, 3 for a quarter, 12 for a year;
 * a custom period counts every budget month it starts or ends in.
 */
export function budgetMonths(from: string, to: string, startDay = 1): number {
  let count = 0
  let bounds = periodBounds('month', from, startDay)
  while (bounds.from <= to && count < 1200) {
    count++
    bounds = shiftPeriod('month', bounds.to, 1, startDay)
  }
  return Math.max(1, count)
}

export interface PeriodSummary extends PeriodSums {
  months: number
  avgIncomeCents: number
  avgConsumptionCents: number
}

/** Sums of `from`–`to` and their averages per budget month, half-even (019 R3). */
export function periodSummary(
  txs: readonly AnalysisTx[],
  categories: ReadonlyMap<string, CategoryInfo>,
  from: string,
  to: string,
  months: number,
): PeriodSummary {
  const sums = sumsBetween(txs, categories, from, to)
  const avg = (total: number) => Number(ratio(total, months, 0) ?? 0)
  return {
    ...sums,
    months,
    avgIncomeCents: avg(sums.incomeCents),
    avgConsumptionCents: avg(sums.consumptionCents),
  }
}

/** One row per period with the change against the same period a year earlier. */
export function monthRows(
  txs: readonly AnalysisTx[],
  categories: ReadonlyMap<string, CategoryInfo>,
  periods: readonly PeriodBounds[],
  today: string,
  startDay = 1,
): MonthRow[] {
  return periods.map((period) => {
    const sums = sumsBetween(txs, categories, period.from, period.to)
    const before = shiftPeriod('month', period.to, -12, startDay)
    const hasBase = txs.some((tx) => tx.bookingDate >= before.from && tx.bookingDate <= before.to)
    const base = sumsBetween(txs, categories, before.from, before.to)
    return {
      label: period.label,
      from: period.from,
      to: period.to,
      ...sums,
      incomeChange: hasBase ? change(sums.incomeCents, base.incomeCents) : null,
      consumptionChange: hasBase ? change(sums.consumptionCents, base.consumptionCents) : null,
      isCurrent: today >= period.from && today <= period.to,
    }
  })
}

export interface Kpis {
  avgIncomeCents: number
  avgConsumptionCents: number
  savingsRate: string | null
  /** Balance ÷ Ø consumption, one decimal; null without consumption. */
  reserveMonths: string | null
}

/**
 * Key figures over the complete months of the range in which the selection had bookings
 * (a new account does not lower the averages with empty months before it existed).
 */
export function kpis(
  rows: readonly MonthRow[],
  firstBookingDate: string | null,
  balanceCents: number,
): Kpis {
  const used = rows.filter(
    (row) => !row.isCurrent && firstBookingDate !== null && row.to >= firstBookingDate,
  )
  const income = used.reduce((sum, row) => sum + row.incomeCents, 0)
  const consumption = used.reduce((sum, row) => sum + row.consumptionCents, 0)
  const avg = (total: number) => (used.length === 0 ? 0 : Number(ratio(total, used.length, 0)))
  const avgConsumption = avg(consumption)
  return {
    avgIncomeCents: avg(income),
    avgConsumptionCents: avgConsumption,
    savingsRate: ratio(income - consumption, income, 6),
    reserveMonths: avgConsumption > 0 ? ratio(balanceCents, avgConsumption, 1) : null,
  }
}

/**
 * Marks transfers that go to or come from the owner's depots or broker cash accounts: the
 * counterparty IBAN or name equals one of those accounts.
 */
export function markDepotTransfers<T extends CashflowTx>(
  txs: readonly (T & { counterparty: string | null; counterpartyIban: string | null })[],
  depots: readonly { name: string; iban: string | null }[],
): (T & { toDepot: boolean })[] {
  const ibans = new Set(
    depots.map((depot) => depot.iban?.replace(/\s/g, '').toUpperCase()).filter(Boolean),
  )
  const names = new Set(depots.map((depot) => depot.name.trim().toLowerCase()))
  return txs.map((tx) => ({
    ...tx,
    toDepot:
      tx.type === 'transfer' &&
      ((!!tx.counterpartyIban && ibans.has(tx.counterpartyIban.replace(/\s/g, '').toUpperCase())) ||
        (!!tx.counterparty && names.has(tx.counterparty.trim().toLowerCase()))),
  }))
}

export interface CounterpartyRow {
  /** Normalized counterparty (018 R14). */
  key: string
  /** Spelling of the latest booking. */
  name: string
  count: number
  /** Absolute sum. */
  sumCents: number
  averageCents: number
}

/**
 * Payees (outflows) and payers (inflows) of the counted bookings, grouped by normalized
 * counterparty, largest sum first (018 US6). Transfers and depot bookings are left out.
 */
export function counterparties(txs: readonly (AnalysisTx & { counterparty: string | null })[]): {
  payees: CounterpartyRow[]
  payers: CounterpartyRow[]
} {
  const groups = new Map<
    string,
    { name: string; date: string; count: number; sum: number; out: boolean }
  >()
  for (const tx of txs) {
    if (tx.toDepot || !relevant(tx) || !tx.counterparty || tx.amountCents === 0) continue
    const out = tx.amountCents < 0
    const key = `${out ? 'out' : 'in'}|${normalizeCounterparty(tx.counterparty) || tx.counterparty}`
    const group = groups.get(key) ?? {
      name: tx.counterparty,
      date: tx.bookingDate,
      count: 0,
      sum: 0,
      out,
    }
    if (tx.bookingDate >= group.date) {
      group.name = tx.counterparty
      group.date = tx.bookingDate
    }
    group.count++
    group.sum += Math.abs(tx.amountCents)
    groups.set(key, group)
  }
  const rows = [...groups].map(([key, group]) => ({
    out: group.out,
    row: {
      key: key.slice(key.indexOf('|') + 1),
      name: group.name,
      count: group.count,
      sumCents: group.sum,
      averageCents: Number(ratio(group.sum, group.count, 0)),
    },
  }))
  const sorted = (out: boolean) =>
    rows
      .filter((item) => item.out === out)
      .map((item) => item.row)
      .sort((a, b) => b.sumCents - a.sumCents || a.name.localeCompare(b.name))
  return { payees: sorted(true), payers: sorted(false) }
}
