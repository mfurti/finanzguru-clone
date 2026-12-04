import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisFlow, FlowMonth } from '@finance/shared'
import FlowPage from '~/pages/analysis/flow.vue'
import FlowTable from '~/components/account-analysis/FlowTable.vue'

const month = (
  from: string,
  to: string,
  label: string,
  extra: Partial<FlowMonth> = {},
): FlowMonth => ({
  label,
  from,
  to,
  incomeCents: 120000,
  consumptionCents: 100000,
  savedCents: 5000,
  saldoCents: 15000,
  savingsRate: '0.166667',
  incomeChange: null,
  consumptionChange: null,
  isCurrent: false,
  ...extra,
})
const flow: AnalysisFlow = {
  months: [
    month('2026-10-01', '2026-10-31', 'Oktober 2026', { consumptionChange: '0.064' }),
    month('2026-11-01', '2026-11-30', 'November 2026', { isCurrent: true }),
  ],
}
registerEndpoint('/api/accounts', () => [
  { id: 'g1', name: 'Giro', type: 'checking', isHidden: false, archivedAt: null },
])
registerEndpoint('/api/account-analysis/flow', () => flow)

describe('Analyse › Geldfluss (018 T009)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
  })

  it('lists months newest first with saved and prior-year change', async () => {
    const wrapper = await mountSuspended(FlowTable, { props: { months: flow.months } })
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('November 2026')
    expect(rows[0]!.text()).toContain('–')
    expect(rows[1]!.text()).toContain('Oktober 2026')
    expect(rows[1]!.text()).toContain('50,00')
    expect(rows[1]!.text()).toContain('+6,4')
    expect(rows[1]!.text()).toContain('16,67')
  })

  it('opens the bookings of a month with the account filter', async () => {
    const wrapper = await mountSuspended(FlowPage, {
      route: { path: '/analysis/flow', query: { accounts: 'g1' } },
    })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="flow-row-2026-10-01"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="flow-chart"]').exists()).toBe(true)
    await wrapper.find('[data-testid="flow-row-2026-10-01"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().path).toBe('/transactions'))
    expect(useRoute().query).toMatchObject({ from: '2026-10-01', to: '2026-10-31', accounts: 'g1' })
  })
})
