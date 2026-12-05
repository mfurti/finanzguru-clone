import {
  ANALYSIS_RANGES,
  type AccountDto,
  type AnalysisRange,
  BANK_ACCOUNT_TYPES,
} from '@finance/shared'

const BANK_TYPES: ReadonlySet<string> = new Set(BANK_ACCOUNT_TYPES)

/**
 * Account filter and range of the Analyse tab (018 R12). Both live in the address
 * (`?accounts=`, `?range=`), so they survive reloads and switching views. Only bank accounts
 * count: ids of depots left over from the Investments filter are dropped, and when none of
 * the selected ids is a bank account, all bank accounts are used.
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

  const range = computed<AnalysisRange>({
    get: () => {
      const raw = route.query.range
      const value = Array.isArray(raw) ? raw[0] : raw
      return (ANALYSIS_RANGES as readonly string[]).includes(value ?? '')
        ? (value as AnalysisRange)
        : '1y'
    },
    set: (value) => {
      const query = { ...route.query }
      if (value === '1y') delete query.range
      else query.range = value
      void router.replace({ query })
    },
  })

  /** Query for `/api/account-analysis/*`. */
  const apiQuery = computed(() => ({ accounts: accountsParam.value, range: range.value }))

  return { bankAccounts, accountsParam, range, apiQuery }
}
