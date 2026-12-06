import { DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import AnalysisSection from '~/pages/analysis.vue'
import AnalysisToolbar from '~/components/account-analysis/AnalysisToolbar.vue'
import { useAnalysisPeriod } from '~/composables/useAnalysisPeriod'
import { useAnalysisQuery } from '~/composables/useAnalysisQuery'

let period!: ReturnType<typeof useAnalysisPeriod>
let analysis!: ReturnType<typeof useAnalysisQuery>
const Probe = defineComponent({
  setup() {
    period = useAnalysisPeriod()
    analysis = useAnalysisQuery()
    return () => null
  },
})

let budgetMonthStart = 1
registerEndpoint('/api/settings', () => ({ ...DEFAULT_OWNER_SETTINGS, budgetMonthStart }))
registerEndpoint('/api/accounts', () => [
  { id: 'g1', name: 'Giro', type: 'checking', isHidden: false, archivedAt: null },
])

async function mountAt(query: Record<string, string>, startDay = 1) {
  budgetMonthStart = startDay
  useState('session').value = { displayName: 'Test' }
  useState('start-page-applied').value = true
  useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS, budgetMonthStart: startDay }
  await mountSuspended(Probe, { route: { path: '/analysis', query } })
  await flushPromises()
}
const query = () => useRoute().query

describe('Analyse period (019 T002)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('reads range mode, a named month and custom dates', async () => {
    await mountAt({ range: '3y' })
    expect(period.kind.value).toBe('range')
    expect(analysis.apiQuery.value).toEqual({ accounts: undefined, range: '3y' })
    await mountAt({ from: '2026-11-01', to: '2026-11-30' })
    expect(period.kind.value).toBe('period')
    expect(period.bounds.value?.label).toBe('November 2026')
    expect(analysis.apiQuery.value).toMatchObject({ from: '2026-11-01', to: '2026-11-30' })
    await mountAt({ from: '2026-11-03', to: '2026-11-17' })
    expect(period.kind.value).toBe('custom')
  })

  it('ignores invalid, one-sided, reversed and future periods', async () => {
    for (const bad of [
      { from: '2026-11-01' },
      { from: '2026-11-31', to: '2026-12-01' },
      { from: '2026-12-01', to: '2026-11-01' },
      { from: '2027-03-01', to: '2027-03-31' },
    ]) {
      await mountAt(bad)
      expect(period.kind.value).toBe('range')
    }
  })

  it('a range removes the period; a period keeps the range for Geldfluss', async () => {
    await mountAt({ range: '6m' })
    await period.enter('month')
    await vi.waitFor(() => expect(query()).toMatchObject({ from: '2026-12-01', to: '2026-12-31' }))
    // The range stays as the chart range of Geldfluss (019 R6).
    expect(query().range).toBe('6m')
    expect(period.nextDisabled.value).toBe(true)
    await period.previous()
    await vi.waitFor(() => expect(query().from).toBe('2026-11-01'))
    period.toRange('3y')
    await vi.waitFor(() => expect(query().range).toBe('3y'))
    expect(query().from).toBeUndefined()
    expect(query().to).toBeUndefined()
  })

  it('follows the budget month start', async () => {
    await mountAt({}, 25)
    await period.enter('month')
    await vi.waitFor(() => expect(query()).toMatchObject({ from: '2026-11-25', to: '2026-12-24' }))
    expect(period.bounds.value?.label).toBe('Dezember 2026')
  })

  it('keeps from/to in the links of period views only', async () => {
    const wrapper = await mountSuspended(AnalysisSection, {
      route: { path: '/analysis', query: { from: '2026-11-01', to: '2026-11-30' } },
    })
    for (const key of ['overview', 'flow', 'counterparties']) {
      expect(wrapper.find(`[data-testid="section-nav-${key}"]`).attributes('href')).toContain(
        'from=2026-11-01',
      )
    }
    for (const key of ['forecast', 'contracts', 'interest']) {
      expect(wrapper.find(`[data-testid="section-nav-${key}"]`).attributes('href')).not.toContain(
        'from=',
      )
    }
  })

  it('toolbar: Zeitraum enters the current month, arrows step, a range leaves (T005)', async () => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS, budgetMonthStart: 1 }
    const wrapper = await mountSuspended(AnalysisToolbar, {
      route: { path: '/analysis', query: { range: '3y' } },
    })
    expect(wrapper.find('[data-testid="analysis-period"]').exists()).toBe(false)
    await wrapper.find('[data-testid="analysis-period-mode"]').trigger('click')
    await vi.waitFor(() => expect(query().from).toBe('2026-12-01'))
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="analysis-period-label"]').text()).toBe('Dezember 2026'),
    )
    expect(wrapper.find('[data-testid="analysis-period-range"]').text()).toContain('31.12.2026')
    expect(
      wrapper.find('[data-testid="analysis-period-next"]').attributes('disabled'),
    ).toBeDefined()
    expect(wrapper.find('[data-testid="analysis-range-3y"]').attributes('aria-selected')).toBe(
      'false',
    )
    await wrapper.find('[data-testid="analysis-period-prev"]').trigger('click')
    await vi.waitFor(() => expect(query()).toMatchObject({ from: '2026-11-01', to: '2026-11-30' }))
    await wrapper.find('[data-testid="analysis-period-current"]').trigger('click')
    await vi.waitFor(() => expect(query().from).toBe('2026-12-01'))
    await wrapper.find('[data-testid="analysis-range-6m"]').trigger('click')
    await vi.waitFor(() => expect(query().range).toBe('6m'))
    expect(query().from).toBeUndefined()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="analysis-period"]').exists()).toBe(false),
    )
  })
})
