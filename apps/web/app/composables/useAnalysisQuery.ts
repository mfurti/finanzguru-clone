import {
  ANALYSIS_RANGES,
  type AccountDto,
  type AnalysisRange,
  BANK_ACCOUNT_TYPES,
  isoDate,
} from '@finance/shared'

const BANK_TYPES: ReadonlySet<string> = new Set(BANK_ACCOUNT_TYPES)

const first = (raw: unknown) => (Array.isArray(raw) ? raw[0] : raw) as string | undefined
const todayIso = () => new Date().toISOString().slice(0, 10)

/** A selected period `from`–`to` (019 R1). */
export interface AnalysisPeriod {
  from: string
  to: string
}

/**
 * Account filter and range of the Analyse tab (018 R12). Both live in the address
 * (`?accounts=`, `?range=`), so they survive reloads and switching views. Only bank accounts
 * count: ids of depots left over from the Investments filter are dropped, and when none of
 * the selected ids is a bank account, all bank accounts are used.
 *
 * Period mode (019 R1): `?from=&to=` replace `range` for Überblick and Gegenparteien; the
 * range stays in the address as the chart range of Geldfluss. Choosing a range removes the
 * period. An invalid, one-sided, reversed or future period is ignored, so the range applies.
 */
export function useAnalysisQuery() {
  const route = useRoute()
  const router = useRouter()
  const { selected } = useAccountFilter()
  const { data: accounts } = useApi<AccountDto[]>('/api/accounts', {
    key: 'accounts',
    default: () => [],
  })

  const bankAccounts = computed(() =>
    (accounts.value ?? []).filter(
      (acc) => BANK_TYPES.has(acc.type) && !acc.isHidden && !acc.archivedAt,
    ),
  )
  const bankSelection = computed(() =>
    selected.value.filter((id) => bankAccounts.value.some((acc) => acc.id === id)),
  )
  /** Value for `accounts=` in API calls; undefined = all bank accounts. */
  const accountsParam = computed(() =>
    bankSelection.value.length > 0 ? bankSelection.value.join(',') : undefined,
  )

  const period = computed<AnalysisPeriod | null>(() => {
    const from = first(route.query.from)
    const to = first(route.query.to)
    if (!from || !to) return null
    if (!isoDate.safeParse(from).success || !isoDate.safeParse(to).success) return null
    if (from > to || from > todayIso()) return null
    return { from, to }
  })

  /** Selects a period; null returns to the range. */
  const setPeriod = (value: AnalysisPeriod | null) => {
    const query = { ...route.query }
    delete query.from
    delete query.to
    if (value) {
      query.from = value.from
      query.to = value.to
    }
    return router.replace({ query })
  }

  const range = computed<AnalysisRange>({
    get: () => {
      const value = first(route.query.range)
      return (ANALYSIS_RANGES as readonly string[]).includes(value ?? '')
        ? (value as AnalysisRange)
        : '1y'
    },
    set: (value) => {
      const query = { ...route.query }
      delete query.from
      delete query.to
      if (value === '1y') delete query.range
      else query.range = value
      void router.replace({ query })
    },
  })

  /** Query for `/api/account-analysis/*`. */
  const apiQuery = computed(() => ({
    accounts: accountsParam.value,
    range: range.value,
    ...(period.value ?? {}),
  }))

  return { bankAccounts, accountsParam, range, period, setPeriod, apiQuery }
}
