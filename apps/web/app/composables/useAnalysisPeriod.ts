import {
  type AnalysisRange,
  type Granularity,
  type PeriodBounds,
  matchPeriod,
  periodBounds,
  periodChoices,
  shiftPeriod,
} from '@finance/shared'

/** What the Analyse toolbar shows: a rolling range, a named period or custom dates (019). */
export type AnalysisPeriodKind = 'range' | 'period' | 'custom'

const todayIso = () => new Date().toISOString().slice(0, 10)

/**
 * Period switcher of Analyse › Überblick, Geldfluss and Gegenparteien (019 R2). Same API as
 * `useBookingPeriod` (017) on top of `useAnalysisQuery`: the selection is only the
 * `from`/`to` in the address, a month follows the owner's budget month start, and nothing
 * after the current period is offered.
 */
export function useAnalysisPeriod() {
  const { period, setPeriod, range } = useAnalysisQuery()
  const { settings } = useSettings()
  const startDay = () => settings.value.budgetMonthStart
  /** Granularity the owner chose while it cannot be read from the dates (custom). */
  const chosen = ref<Granularity>('month')

  const match = computed(() =>
    period.value ? matchPeriod(period.value.from, period.value.to, startDay()) : null,
  )
  const kind = computed<AnalysisPeriodKind>(() => {
    if (!period.value) return 'range'
    return match.value ? 'period' : 'custom'
  })
  const bounds = computed<PeriodBounds | null>(() => match.value?.bounds ?? null)
  const anchor = computed(() => bounds.value?.to ?? period.value?.from ?? todayIso())

  const apply = (value: PeriodBounds) => setPeriod({ from: value.from, to: value.to })
  const shifted = (steps: number) => shiftPeriod(granularity.value, anchor.value, steps, startDay())

  const granularity = computed<Granularity>({
    get: () => match.value?.granularity ?? chosen.value,
    set: (value) => {
      chosen.value = value
      void apply(
        periodBounds(value, kind.value === 'range' ? todayIso() : anchor.value, startDay()),
      )
    },
  })

  const isCurrent = computed(() => {
    const today = todayIso()
    return !!period.value && period.value.from <= today && today <= period.value.to
  })
  const nextDisabled = computed(() => shifted(1).from > todayIso())
  /** Periods of the last five years for the dropdown (017 `periodChoices`). */
  const choices = computed(() => periodChoices(granularity.value, todayIso(), startDay()))

  return {
    kind,
    granularity,
    bounds,
    isCurrent,
    nextDisabled,
    choices,
    from: computed(() => period.value?.from ?? ''),
    to: computed(() => period.value?.to ?? ''),
    startDay,
    /** Enters period mode at the current period of `value`. */
    enter: (value: Granularity = 'month') => {
      chosen.value = value
      return apply(periodBounds(value, todayIso(), startDay()))
    },
    previous: () => apply(shifted(-1)),
    next: () => (nextDisabled.value ? Promise.resolve() : apply(shifted(1))),
    current: () => apply(periodBounds(granularity.value, todayIso(), startDay())),
    pick: (from: string, to: string) => setPeriod({ from, to }),
    /** Leaves period mode for a rolling range. */
    toRange: (value: AnalysisRange) => {
      range.value = value
    },
  }
}
