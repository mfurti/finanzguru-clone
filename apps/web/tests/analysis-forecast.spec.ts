import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type AnalysisForecast, DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import ForecastPage from '~/pages/analysis/forecast.vue'
import ForecastTable from '~/components/account-analysis/ForecastTable.vue'

const forecast: AnalysisForecast = {
  scope: 'month',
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
registerEndpoint('/api/account-analysis/forecast', () => forecast)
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
})
