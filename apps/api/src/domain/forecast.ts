/**
 * Prognose (018 R7): actual bookings of the period up to today plus what is still expected –
 * regular income, contract and insurance payments, savings into the depot, one-off amounts
 * the owner entered and variable expenses estimated from the last complete periods. Pure and
 * explainable; all amounts integer cents. Variable spending: the usual amount of the whole
 * period (per day × days) minus what was already spent, spread over the remaining days.
 */
import { D } from './money'

export type ForecastKind = 'income' | 'fixed' | 'variable' | 'saving'

/** A counted booking of the period (amount positive, the kind says the direction). */
export interface ForecastActual {
  key: string
  label: string
  kind: ForecastKind
  date: string
  amountCents: number
}

/** Something still expected in the period (amount positive). */
export type ForecastEvent = ForecastActual

export interface VariableRate {
  /** Cents per day: average, lowest and highest of the basis periods. */
  avg: number
  low: number
  high: number
  basisMonths: number
}

export interface ForecastInput {
  today: string
  from: string
  to: string
  balanceTodayCents: number
  actual: readonly ForecastActual[]
  expected: readonly ForecastEvent[]
  variable: VariableRate | null
  limitCents: number | null
  /** End-of-day balances from the period start up to today. */
  actualCourse: readonly { date: string; balanceCents: number }[]
}

export interface ForecastRow {
  key: string
  label: string
  kind: ForecastKind
  actualCents: number
  expectedCents: number
  totalCents: number
  expectedDate: string | null
}

export interface Triple {
  actual: number
  expected: number
  total: number
}

export interface CoursePoint {
  date: string
  balanceCents: number
  lowCents: number
  highCents: number
  actual: boolean
}

export interface ForecastResult {
  rows: ForecastRow[]
  incomeCents: Triple
  expenseCents: Triple
  surplusCents: Triple
  savingCents: Triple
  balanceTodayCents: number
  expectedBalanceCents: number
  rangeCents: { low: number; high: number } | null
  lowest: { date: string; balanceCents: number }
  course: CoursePoint[]
  basisMonths: number
  belowLimit: boolean
  limitCents: number | null
  missing: ('variable' | 'income')[]
}

const DAY = 86_400_000
const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
export const daysInclusive = (from: string, to: string) =>
  to < from
    ? 0
    : Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY) + 1

const roundCents = (value: number) => new D(value).toDecimalPlaces(0).toNumber()

/**
 * Variable spending per day from complete periods (018 R7): average over all their days,
 * lowest and highest per-day value of a single period; null without any period.
 */
export function variableRate(
  periods: readonly { variableCents: number; days: number }[],
): VariableRate | null {
  const used = periods.filter((period) => period.days > 0)
  if (used.length === 0) return null
  const perDay = used.map((period) => period.variableCents / period.days)
  const total = used.reduce((sum, period) => sum + period.variableCents, 0)
  const days = used.reduce((sum, period) => sum + period.days, 0)
  return {
    avg: total / days,
    low: Math.min(...perDay),
    high: Math.max(...perDay),
    basisMonths: used.length,
  }
}

const SIGN: Readonly<Record<ForecastKind, number>> = {
  income: 1,
  fixed: -1,
  variable: -1,
  saving: -1,
}
const ORDER: Readonly<Record<ForecastKind, number>> = {
  income: 0,
  fixed: 1,
  variable: 2,
  saving: 3,
}

/** The month (or any period) from actual and expected parts (FR-015–FR-019). */
export function forecastPeriod(input: ForecastInput): ForecastResult {
  const remaining = daysInclusive(addDays(input.today, 1), input.to)
  const periodDays = daysInclusive(input.from, input.to)
  const variable = input.variable
  const spentVariable = input.actual
    .filter((item) => item.kind === 'variable')
    .reduce((sum, item) => sum + item.amountCents, 0)
  /** The usual spending of the whole period minus what was already spent (never below 0). */
  const restOf = (rate: number) =>
    remaining > 0 ? Math.max(0, roundCents(rate * periodDays) - spentVariable) : 0
  const variableEvents: ForecastEvent[] =
    variable && remaining > 0
      ? [
          {
            key: 'variable',
            label: 'variable',
            kind: 'variable',
            date: input.to,
            amountCents: restOf(variable.avg),
          },
        ]
      : []

  const rows = new Map<string, ForecastRow>()
  const row = (item: ForecastActual) => {
    const existing = rows.get(item.key)
    if (existing) return existing
    const created: ForecastRow = {
      key: item.key,
      label: item.label,
      kind: item.kind,
      actualCents: 0,
      expectedCents: 0,
      totalCents: 0,
      expectedDate: null,
    }
    rows.set(item.key, created)
    return created
  }
  for (const item of input.actual) row(item).actualCents += item.amountCents
  for (const item of [...input.expected, ...variableEvents]) {
    const target = row(item)
    target.expectedCents += item.amountCents
    if (item.kind !== 'variable' && (!target.expectedDate || item.date < target.expectedDate))
      target.expectedDate = item.date
  }
  if (!rows.has('variable'))
    row({ key: 'variable', label: 'variable', kind: 'variable', date: input.to, amountCents: 0 })
  if (!rows.has('fixed'))
    row({ key: 'fixed', label: 'fixed', kind: 'fixed', date: input.to, amountCents: 0 })
  for (const item of rows.values()) item.totalCents = item.actualCents + item.expectedCents

  const sum = (kinds: ForecastKind[]): Triple => {
    const list = [...rows.values()].filter((item) => kinds.includes(item.kind))
    return {
      actual: list.reduce((total, item) => total + item.actualCents, 0),
      expected: list.reduce((total, item) => total + item.expectedCents, 0),
      total: list.reduce((total, item) => total + item.totalCents, 0),
    }
  }
  const income = sum(['income'])
  const expense = sum(['fixed', 'variable'])
  const saving = sum(['saving'])
  const surplus = {
    actual: income.actual - expense.actual,
    expected: income.expected - expense.expected,
    total: income.total - expense.total,
  }

  // Day-by-day course from tomorrow on: dated events on their day, variable spread evenly.
  const events = [...input.expected].sort((a, b) => a.date.localeCompare(b.date))
  const course: CoursePoint[] = input.actualCourse.map((point) => ({
    date: point.date,
    balanceCents: point.balanceCents,
    lowCents: point.balanceCents,
    highCents: point.balanceCents,
    actual: true,
  }))
  if (course.length === 0 || course.at(-1)!.date !== input.today)
    course.push({
      date: input.today,
      balanceCents: input.balanceTodayCents,
      lowCents: input.balanceTodayCents,
      highCents: input.balanceTodayCents,
      actual: true,
    })
  let balance = input.balanceTodayCents
  let index = 0
  // Events dated today or earlier that are still expected fall on tomorrow.
  for (let day = 1; day <= remaining; day++) {
    const date = addDays(input.today, day)
    while (index < events.length && events[index]!.date <= date) {
      const event = events[index++]!
      balance += SIGN[event.kind] * event.amountCents
    }
    const spent = (rate: number) => roundCents((restOf(rate) * day) / remaining)
    course.push({
      date,
      balanceCents: balance - (variable ? spent(variable.avg) : 0),
      lowCents: balance - (variable ? spent(variable.high) : 0),
      highCents: balance - (variable ? spent(variable.low) : 0),
      actual: false,
    })
  }
  const expectedBalance =
    input.balanceTodayCents + income.expected - expense.expected - saving.expected
  const lowestPoint = course
    .filter((point) => point.date >= input.today)
    .reduce((min, point) => (point.balanceCents < min.balanceCents ? point : min))
  const missing: ('variable' | 'income')[] = []
  if (!variable) missing.push('variable')
  if (income.total === 0) missing.push('income')

  return {
    rows: [...rows.values()].sort(
      (a, b) => ORDER[a.kind] - ORDER[b.kind] || b.totalCents - a.totalCents,
    ),
    incomeCents: income,
    expenseCents: expense,
    surplusCents: surplus,
    savingCents: saving,
    balanceTodayCents: input.balanceTodayCents,
    expectedBalanceCents: expectedBalance,
    rangeCents:
      variable && remaining > 0
        ? {
            low: expectedBalance + restOf(variable.avg) - restOf(variable.high),
            high: expectedBalance + restOf(variable.avg) - restOf(variable.low),
          }
        : null,
    lowest: { date: lowestPoint.date, balanceCents: lowestPoint.balanceCents },
    course,
    basisMonths: variable?.basisMonths ?? 0,
    belowLimit: input.limitCents !== null && lowestPoint.balanceCents < input.limitCents,
    limitCents: input.limitCents,
    missing,
  }
}
