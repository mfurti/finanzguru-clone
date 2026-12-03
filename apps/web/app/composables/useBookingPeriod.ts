import {
  type Granularity,
  type PeriodBounds,
  matchPeriod,
  periodBounds,
  shiftPeriod,
} from '@finance/shared'

/** What the transactions period switcher shows (017, data-model.md). */
export type BookingPeriodKind = 'all' | 'period' | 'custom'

const todayIso = () => new Date().toISOString().slice(0, 10)

/**
 * Period switcher of Übersicht › Transaktionen (017 US1, research R1). It keeps no period of
 * its own: the selection is derived from the booking filter's `from`/`to` in the address and
 * every action writes only those two dates, so links, tiles, export and the filter panel
 * stay in step. A month follows the owner's budget month start, like the budget.
 */
export function useBookingPeriod() {
  const { state, set } = useBookingQuery({ routeSync: true })
  const { settings } = useSettings()
  const startDay = () => settings.value.budgetMonthStart
  /** Granularity the owner chose while it cannot be read from the dates (Alle, custom). */
  const chosen = ref<Granularity>('month')

  const match = computed(() => matchPeriod(state.value.from, state.value.to, startDay()))
  const kind = computed<BookingPeriodKind>(() => {
    if (match.value) return 'period'
    return state.value.from || state.value.to ? 'custom' : 'all'
  })
  const bounds = computed<PeriodBounds | null>(() => match.value?.bounds ?? null)
  /** A date inside the shown period: its end, the custom start, or today. */
  const anchor = computed(
    () => bounds.value?.to ?? (state.value.from || state.value.to || todayIso()),
  )

  const apply = (period: PeriodBounds) => set({ from: period.from, to: period.to })
  const shifted = (steps: number) => shiftPeriod(granularity.value, anchor.value, steps, startDay())

  const granularity = computed<Granularity>({
    get: () => match.value?.granularity ?? chosen.value,
    set: (value) => {
      chosen.value = value
      // From "Alle" the new granularity starts at the current period.
      void apply(periodBounds(value, kind.value === 'all' ? todayIso() : anchor.value, startDay()))
    },
  })

  const isCurrent = computed(() => {
    const today = todayIso()
    return !!bounds.value && bounds.value.from <= today && today <= bounds.value.to
  })
  /** No period after the current one (FR-007). */
  const nextDisabled = computed(() => shifted(1).from > todayIso())

  return {
    kind,
    granularity,
    bounds,
    isCurrent,
    nextDisabled,
    from: computed(() => state.value.from),
    to: computed(() => state.value.to),
    startDay,
    previous: () => apply(shifted(-1)),
    next: () => (nextDisabled.value ? Promise.resolve() : apply(shifted(1))),
    current: () => apply(periodBounds(granularity.value, todayIso(), startDay())),
    pick: (from: string, to: string) => set({ from, to }),
    all: () => set({ from: '', to: '' }),
  }
}
