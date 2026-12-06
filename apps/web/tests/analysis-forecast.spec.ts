import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type AnalysisForecast, DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import ForecastPage from '~/pages/analysis/forecast.vue'
import ForecastTable from '~/components/account-analysis/ForecastTable.vue'

const forecast: AnalysisForecast = {
  scope: 'month',
  mode: 'current',
  from: '2026-12-01',
  to: '2026-12-31',
  label: 'Dezember 2026',
  today: '2026-12-04',
  rows: [
    {
      key: 'income:eltern',
      label: 'Eltern',
      kind: 'income',
      actualCents: 60000,
      expectedCents: 0,
      totalCents: 60000,
      expectedDate: null,
    },
    {
      key: 'income:job',
      label: 'Werkstudentenjob',
      kind: 'income',
      actualCents: 0,
      expectedCents: 52000,
      totalCents: 52000,
      expectedDate: '2026-12-28',
    },
    {
      key: 'fixed',
      label: 'fixed',
      kind: 'fixed',
      actualCents: 43499,
      expectedCents: 17741,
      totalCents: 61240,
      expectedDate: '2026-12-05',
    },
    {
      key: 'variable',
      label: 'variable',
      kind: 'variable',
      actualCents: 5830,
      expectedCents: 34250,
      totalCents: 40080,
      expectedDate: null,
    },
    {
      key: 'saving',
      label: 'saving',
      kind: 'saving',
      actualCents: 0,
      expectedCents: 5000,
      totalCents: 5000,
      expectedDate: '2026-12-15',
    },
  ],
  incomeCents: { actual: 60000, expected: 52000, total: 112000 },
  expenseCents: { actual: 49329, expected: 51991, total: 101320 },
  surplusCents: { actual: 10671, expected: 9, total: 10680 },
  savingCents: { actual: 0, expected: 5000, total: 5000 },
  balanceTodayCents: 320015,
  expectedBalanceCents: 315024,
  rangeCents: { low: 309000, high: 322000 },
  lowest: { date: '2026-12-27', balanceCents: 276098 },
  course: [
    { date: '2026-12-04', balanceCents: 320015, lowCents: 320015, highCents: 320015, actual: true },
    {
      date: '2026-12-31',
      balanceCents: 315024,
      lowCents: 309000,
      highCents: 322000,
      actual: false,
    },
  ],
  basisMonths: 2,
  belowLimit: true,
  limitCents: 300000,
  missing: [],
}
registerEndpoint('/api/accounts', () => [])
let forecastQuery: Record<string, string> = {}
registerEndpoint('/api/account-analysis/forecast', (event) => {
  forecastQuery = Object.fromEntries(new URL(event.node.req.url!, 'http://x').searchParams)
  return forecastQuery.from
    ? { ...forecast, mode: 'next', from: '2027-01-01', to: '2027-01-31', label: 'Januar 2027' }
    : forecast
})
registerEndpoint('/api/account-analysis/forecast/review', () => ({
  scope: 'month',
  from: '2026-11-01',
  to: '2026-11-30',
  label: 'November 2026',
  actual: forecast,
  asOf: null,
  asOfDate: null,
  inRange: null,
  reason: 'no-data',
  months: [],
}))
registerEndpoint('/api/expected-amounts', () => [
  {
    id: 'e1',
    label: 'Weihnachtsgeld',
    amountCents: 8000,
    direction: 'in',
    date: '2026-12-24',
    accountId: null,
  },
])
registerEndpoint('/api/settings', () => ({
  ...DEFAULT_OWNER_SETTINGS,
  forecastLowerLimitCents: 300000,
}))

describe('Analyse › Prognose (018 T020)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    useState('owner-settings').value = {
      ...DEFAULT_OWNER_SETTINGS,
      forecastLowerLimitCents: 300000,
    }
  })

  it('shows actual, expected and total per row and the surplus', async () => {
    const wrapper = await mountSuspended(ForecastTable, { props: { data: forecast } })
    const row = (key: string) => wrapper.find(`[data-testid="forecast-row-${key}"]`).text()
    expect(row('income:job')).toContain('Werkstudentenjob')
    expect(row('income:job')).toContain('ca. 28.12.2026')
    expect(row('fixed')).toContain('Verträge (Fixkosten)')
    expect(row('fixed')).toContain('-612,40')
    expect(row('variable')).toContain('Variable Ausgaben')
    expect(wrapper.find('[data-testid="forecast-surplus"]').text()).toContain('+106,80')
    expect(wrapper.text()).toContain('Sparrate ins Depot')
  })

  it('renders tiles, warning, missing-months hint and expected amounts', async () => {
    const wrapper = await mountSuspended(ForecastPage, { route: '/analysis/forecast' })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="forecast-balance"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="forecast-balance"]').text()).toContain('3.150,24')
    expect(wrapper.find('[data-testid="forecast-range"]').text()).toContain('3.090,00')
    expect(wrapper.find('[data-testid="forecast-lowest"]').text()).toContain('27.12.2026')
    expect(wrapper.find('[data-testid="forecast-limit-warning"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="forecast-missing"]').text()).toContain(
      '2 vollständigen Monaten',
    )
    expect(wrapper.find('[data-testid="expected-row-e1"]').text()).toContain('Weihnachtsgeld')
    expect(wrapper.text()).toContain('Schätzung')
  })

  describe('period switcher (019 T014)', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    it('steps back and forward to the next month only', async () => {
      const wrapper = await mountSuspended(ForecastPage, { route: '/analysis/forecast' })
      await flushPromises()
      const label = () => wrapper.find('[data-testid="forecast-period-label"]').text()
      await vi.waitFor(() => expect(label()).toBe('Dezember 2026'))
      expect(wrapper.find('[data-testid="forecast-period-granularity"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="forecast-next"]').exists()).toBe(false)
      await wrapper.find('[data-testid="forecast-period-next"]').trigger('click')
      await vi.waitFor(() => expect(useRoute().query.from).toBe('2027-01-01'))
      await vi.waitFor(() => expect(forecastQuery.from).toBe('2027-01-01'))
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="forecast-next"]').exists()).toBe(true),
      )
      expect(label()).toBe('Januar 2027')
      expect(
        wrapper.find('[data-testid="forecast-period-next"]').attributes('disabled'),
      ).toBeDefined()
      expect(wrapper.find('[data-testid="forecast-table"]').text()).not.toContain('Ist bis heute')
      expect(wrapper.find('[data-testid="forecast-today"]').text()).toContain('Erwarteter Stand')
      await wrapper.find('[data-testid="forecast-period-current"]').trigger('click')
      await vi.waitFor(() => expect(useRoute().query.from).toBeUndefined())
      await wrapper.find('[data-testid="forecast-period-prev"]').trigger('click')
      await vi.waitFor(() => expect(useRoute().query.from).toBe('2026-11-01'))
      expect(label()).toBe('November 2026')
    })

    it('shows a year and ignores a period beyond the next one', async () => {
      const wrapper = await mountSuspended(ForecastPage, {
        route: { path: '/analysis/forecast', query: { scope: 'year', from: '2029-01-01' } },
      })
      await flushPromises()
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="forecast-period-label"]').text()).toBe('2026'),
      )
    })
  })
})
