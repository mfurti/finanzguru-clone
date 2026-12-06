import {
  type PeriodBounds,
  isoDate,
  periodBounds,
  periodChoices,
  shiftPeriod,
} from '@finance/shared'

/** What Prognose shows: the current period, the next one as projection, or a past one. */
export type ForecastMode = 'current' | 'next' | 'past'

const todayIso = () => new Date().toISOString().slice(0, 10)

/**
 * Month or year switcher of Analyse › Prognose (019 US3, R7): `scope` and `from` (start of
 * the shown period) live in the address. Back without limit, forward only to the next
 * period; anything later or invalid shows the current period. Follows the budget month start.
 */
export function useForecastPeriod() {
  const route = useRoute()
  const router = useRouter()
  const { settings } = useSettings()
  const startDay = () => settings.value.budgetMonthStart

  const scope = computed<'month' | 'year'>({
    get: () => (route.query.scope === 'year' ? 'year' : 'month'),
    set: (value) => {
      const query = { ...route.query }
      delete query.from
      if (value === 'month') delete query.scope
      else query.scope = value
      void router.replace({ query })
    },
  })
  const current = computed(() => periodBounds(scope.value, todayIso(), startDay()))
  const next = computed(() => shiftPeriod(scope.value, todayIso(), 1, startDay()))
  const shown = computed<PeriodBounds>(() => {
    const raw = route.query.from
    const from = typeof raw === 'string' ? raw : ''
    if (!from || !isoDate.safeParse(from).success) return current.value
    const bounds = periodBounds(scope.value, from, startDay())
    return bounds.from > next.value.from ? current.value : bounds
  })
  const mode = computed<ForecastMode>(() => {
    if (shown.value.from === current.value.from) return 'current'
    return shown.value.from === next.value.from ? 'next' : 'past'
  })

  const show = (bounds: PeriodBounds) => {
    const query = { ...route.query }
    if (bounds.from === current.value.from) delete query.from
    else query.from = bounds.from
    return router.replace({ query })
  }
  /** The next period first, then the current one and five years back. */
  const choices = computed(() => [
    next.value,
    ...periodChoices(scope.value, todayIso(), startDay()),
  ])

  return {
    scope,
    shown,
    mode,
    current,
    next,
    choices,
    nextDisabled: computed(() => mode.value === 'next'),
    previous: () => show(shiftPeriod(scope.value, shown.value.to, -1, startDay())),
    forward: () =>
      mode.value === 'next'
        ? Promise.resolve()
        : show(shiftPeriod(scope.value, shown.value.to, 1, startDay())),
    toCurrent: () => show(current.value),
    pick: (from: string) => show(periodBounds(scope.value, from, startDay())),
  }
}
