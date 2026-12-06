import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type AnalysisForecast, type AnalysisReview, DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import ForecastPage from '~/pages/analysis/forecast.vue'
import ForecastReview from '~/components/account-analysis/ForecastReview.vue'

const triple = (actual: number, expected: number) => ({
  actual,
  expected,
  total: actual + expected,
})
const forecast = (
  today: string,
  rows: AnalysisForecast['rows'],
  extra: Partial<AnalysisForecast> = {},
): AnalysisForecast => ({
  scope: 'month',
  mode: 'current',
  from: '2026-10-01',
  to: '2026-10-31',
  label: 'Oktober 2026',
  today,
  rows,
  incomeCents: triple(0, 0),
  expenseCents: triple(0, 0),
  surplusCents: triple(0, 0),
  savingCents: triple(0, 0),
  balanceTodayCents: 300000,
  expectedBalanceCents: 300000,
  rangeCents: null,
  lowest: { date: today, balanceCents: 300000 },
  course: [
    { date: today, balanceCents: 300000, lowCents: 300000, highCents: 300000, actual: true },
  ],
  basisMonths: 3,
  belowLimit: false,
  limitCents: null,
  missing: [],
  ...extra,
})
const row = (
  key: string,
  kind: 'income' | 'fixed' | 'variable' | 'saving',
  actualCents: number,
  expectedCents: number,
) => ({
  key,
  label: key,
  kind,
  actualCents,
  expectedCents,
  totalCents: actualCents + expectedCents,
  expectedDate: null,
})

const actual = forecast(
  '2026-10-31',
  [row('income:job', 'income', 120000, 0), row('variable', 'variable', 45000, 0)],
  { surplusCents: triple(75000, 0), expectedBalanceCents: 310000 },
)
const asOf = forecast(
  '2026-10-05',
  [row('income:job', 'income', 0, 120000), row('variable', 'variable', 5000, 35000)],
  {
    surplusCents: triple(-5000, 85000),
    expectedBalanceCents: 320000,
    rangeCents: { low: 305000, high: 330000 },
  },
)
const month: AnalysisReview = {
  scope: 'month',
  from: '2026-10-01',
  to: '2026-10-31',
  label: 'Oktober 2026',
  actual,
  asOf,
  asOfDate: '2026-10-05',
  inRange: true,
  reason: null,
  months: [],
}

let reviewQuery: Record<string, string> = {}
registerEndpoint('/api/accounts', () => [])
registerEndpoint('/api/expected-amounts', () => [])
registerEndpoint('/api/settings', () => DEFAULT_OWNER_SETTINGS)
registerEndpoint('/api/account-analysis/forecast', () => actual)
registerEndpoint('/api/account-analysis/forecast/review', (event) => {
  reviewQuery = Object.fromEntries(new URL(event.node.req.url!, 'http://x').searchParams)
  return month
})

describe('Prognose review (019 T015)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS }
  })

  it('shows actual, expected on day 5 and the difference per row', async () => {
    const wrapper = await mountSuspended(ForecastReview, { props: { review: month } })
    const text = (id: string) => wrapper.find(`[data-testid="${id}"]`).text()
    expect(text('review-row-income:job')).toContain('1.200,00')
    // Variable: actual -450,00, expected -400,00, difference -50,00.
    expect(text('review-row-variable')).toContain('-450,00')
    expect(text('review-row-variable')).toContain('-400,00')
    expect(text('review-row-variable')).toContain('-50,00')
    expect(text('review-row-surplus')).toContain('+750,00')
    expect(text('review-row-surplus')).toContain('+800,00')
    expect(text('forecast-review-inrange')).toContain('in der erwarteten Spanne')
    expect(text('forecast-review-table')).toContain('05.10.2026')
    expect(text('forecast-review-stored')).toContain('heute gespeichert')
    expect(wrapper.find('[data-testid="forecast-review-nodata"]').exists()).toBe(false)
  })

  it('shows only the result without data before day 5', async () => {
    const wrapper = await mountSuspended(ForecastReview, {
      props: {
        review: { ...month, asOf: null, asOfDate: null, inRange: null, reason: 'no-data' },
      },
    })
    expect(wrapper.find('[data-testid="forecast-review-nodata"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="forecast-review-inrange"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="review-row-variable"]').text()).toContain('–')
  })

  it('lists the months of a year', async () => {
    const year: AnalysisReview = {
      ...month,
      scope: 'year',
      from: '2025-01-01',
      to: '2025-12-31',
      label: '2025',
      asOf: null,
      asOfDate: null,
      inRange: null,
      months: [
        {
          label: 'Januar 2025',
          from: '2025-01-01',
          to: '2025-01-31',
          expectedSurplusCents: 10000,
          actualSurplusCents: 12000,
          expectedBalanceCents: 300000,
          actualBalanceCents: 302000,
          inRange: false,
        },
        {
          label: 'Februar 2025',
          from: '2025-02-01',
          to: '2025-02-28',
          expectedSurplusCents: null,
          actualSurplusCents: 5000,
          expectedBalanceCents: null,
          actualBalanceCents: 307000,
          inRange: null,
        },
      ],
    }
    const wrapper = await mountSuspended(ForecastReview, { props: { review: year } })
    expect(wrapper.find('[data-testid="review-month-2025-01-01"]').text()).toContain('nein')
    expect(wrapper.find('[data-testid="review-month-2025-02-01"]').text()).toContain('–')
  })

  describe('page', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
    })
    afterEach(() => vi.useRealTimers())

    it('loads the review for a past month', async () => {
      const wrapper = await mountSuspended(ForecastPage, {
        route: { path: '/analysis/forecast', query: { from: '2026-10-01' } },
      })
      await flushPromises()
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="forecast-review"]').exists()).toBe(true),
      )
      expect(reviewQuery).toMatchObject({ scope: 'month', from: '2026-10-01' })
      expect(wrapper.find('[data-testid="forecast-period-label"]').text()).toBe('Oktober 2026')
      expect(wrapper.find('[data-testid="forecast-table"]').exists()).toBe(false)
    })
  })
})
