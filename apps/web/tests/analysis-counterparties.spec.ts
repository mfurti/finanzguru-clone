import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisCounterparties } from '@finance/shared'
import CounterpartiesPage from '~/pages/analysis/counterparties.vue'

const row = (i: number) => ({
  key: `p${i}`,
  name: `Partei ${i}`,
  count: 2,
  sumCents: 10000 - i,
  averageCents: 5000,
})
let data: AnalysisCounterparties
const full: AnalysisCounterparties = {
  from: '2025-12-05',
  to: '2026-12-05',
  payees: Array.from({ length: 12 }, (_, i) => row(i)),
  payers: [{ key: 'eltern', name: 'Eltern', count: 12, sumCents: 720000, averageCents: 60000 }],
}
registerEndpoint('/api/accounts', () => [])
let lastQuery: Record<string, unknown> = {}
registerEndpoint('/api/account-analysis/counterparties', (event) => {
  lastQuery = Object.fromEntries(new URL(event.node.req.url!, 'http://x').searchParams)
  return data
})

describe('Analyse › Gegenparteien (018 T024)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    data = full
  })

  it('shows 10 payees, expands, and opens bookings of a counterparty', async () => {
    const wrapper = await mountSuspended(CounterpartiesPage, { route: '/analysis/counterparties' })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.find('[data-testid="payees"]').exists()).toBe(true))
    expect(wrapper.findAll('[data-testid="payees"] tbody tr')).toHaveLength(10)
    await wrapper.find('[data-testid="parties-more"]').trigger('click')
    expect(wrapper.findAll('[data-testid="payees"] tbody tr')).toHaveLength(12)
    expect(wrapper.find('[data-testid="payers"]').text()).toContain('Eltern')
    await wrapper.find('[data-testid="party-row-eltern"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().path).toBe('/transactions'))
    expect(useRoute().query).toMatchObject({ q: 'Eltern', from: '2025-12-05', to: '2026-12-05' })
  })

  it('asks for the selected period and carries it into the drill-down (019 T007)', async () => {
    data = { ...full, from: '2026-11-01', to: '2026-11-30' }
    const wrapper = await mountSuspended(CounterpartiesPage, {
      route: { path: '/analysis/counterparties', query: { from: '2026-11-01', to: '2026-11-30' } },
    })
    await flushPromises()
    await vi.waitFor(() =>
      expect(lastQuery).toMatchObject({ from: '2026-11-01', to: '2026-11-30' }),
    )
    await vi.waitFor(() => expect(wrapper.find('[data-testid="payers"]').exists()).toBe(true))
    await wrapper.find('[data-testid="party-row-eltern"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().path).toBe('/transactions'))
    expect(useRoute().query).toMatchObject({ from: '2026-11-01', to: '2026-11-30' })
  })

  it('shows an empty state for a period without bookings', async () => {
    data = { from: '2020-01-01', to: '2020-01-31', payees: [], payers: [] }
    const wrapper = await mountSuspended(CounterpartiesPage, {
      route: { path: '/analysis/counterparties', query: { from: '2020-01-01', to: '2020-01-31' } },
    })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="analysis-period-empty"]').exists()).toBe(true),
    )
  })
})
