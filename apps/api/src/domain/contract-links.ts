/**
 * Payments of a contract, price changes and reminders (018 R6, R8). Links are computed from
 * the bookings each time; only the owner's corrections are stored.
 */
import type { ContractLinkMode, MoneyDirection } from '@finance/shared'
import { normalizeCounterparty } from './recurring'

export interface LinkBooking {
  id: string
  date: string
  amountCents: number
  counterparty: string | null
  accountId: string
}

export interface LinkContract {
  counterparty: string
  accountId: string | null
  direction: MoneyDirection
  amountCents: number
  startDate: string
}

export interface LinkedPayment extends LinkBooking {
  /** `auto` = matched by the rule, `linked` = set by the owner. */
  mode: 'auto' | 'linked'
}

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

/**
 * Same counterparty after normalizing: equal names allow amounts within ±25 % (a price
 * change stays linked); a name that only contains the other needs ±10 %.
 */
export function matchesContract(contract: LinkContract, booking: LinkBooking): boolean {
  if (!booking.counterparty) return false
  if (contract.accountId && booking.accountId !== contract.accountId) return false
  if ((contract.direction === 'out') !== booking.amountCents < 0) return false
  if (booking.date < addDays(contract.startDate, -7)) return false
  const name = normalizeCounterparty(contract.counterparty)
  const other = normalizeCounterparty(booking.counterparty)
  if (!name || !other) return false
  const amount = Math.abs(booking.amountCents)
  const tolerance = (share: number) =>
    Math.abs(amount - contract.amountCents) <= contract.amountCents * share
  if (name === other) return tolerance(0.25)
  const contains = (a: string, b: string) => b.length >= 4 && a.includes(b)
  return (contains(name, other) || contains(other, name)) && tolerance(0.1)
}

/** Payments of the contract, oldest first: rule matches plus forced links, minus exclusions. */
export function linkedPayments(
  contract: LinkContract,
  bookings: readonly LinkBooking[],
  overrides: ReadonlyMap<string, ContractLinkMode>,
): LinkedPayment[] {
  const result: LinkedPayment[] = []
  for (const booking of bookings) {
    const override = overrides.get(booking.id)
    if (override === 'unlinked') continue
    if (override === 'linked') result.push({ ...booking, mode: 'linked' })
    else if (matchesContract(contract, booking)) result.push({ ...booking, mode: 'auto' })
  }
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

/** Latest change between two consecutive payments, or null. */
export function priceChange(
  payments: readonly LinkedPayment[],
): { fromCents: number; toCents: number; date: string } | null {
  for (let i = payments.length - 1; i > 0; i--) {
    const from = Math.abs(payments[i - 1]!.amountCents)
    const to = Math.abs(payments[i]!.amountCents)
    if (from !== to) return { fromCents: from, toCents: to, date: payments[i]!.date }
  }
  return null
}

/**
 * A reminder is due from `cancellableBy − reminderDays` until `cancellableBy`, unless the
 * owner dismissed it for exactly that date.
 */
export function reminderDue(
  cancellableBy: string,
  reminderDays: number,
  dismissedFor: string | null,
  today: string,
): boolean {
  if (dismissedFor === cancellableBy) return false
  return today >= addDays(cancellableBy, -reminderDays) && today <= cancellableBy
}
