import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisFlow, FlowMonth } from '@finance/shared'
import FlowPage from '~/pages/analysis/flow.vue'
import FlowTable from '~/components/account-analysis/FlowTable.vue'
import FlowMonthCard from '~/components/account-analysis/FlowMonthCard.vue'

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
    month('2026-11-01', '2026-11-30', 'November 2026', {
      isCurrent: true,
      consumptionCents: 0,
    }),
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
    expect(rows[0]!.text()).not.toContain('-0,00')
    expect(rows[1]!.text()).toContain('Oktober 2026')
    expect(rows[1]!.text()).toContain('50,00')
    expect(rows[1]!.text()).toContain('+6,4')
    expect(rows[1]!.text()).toContain('16,67')
  })

  it('selects a month by row click and shows its card with the bookings link (019 T010)', async () => {
    const wrapper = await mountSuspended(FlowPage, {
      route: { path: '/analysis/flow', query: { accounts: 'g1', range: '6m' } },
    })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="flow-row-2026-10-01"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="flow-chart"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="flow-month-card"]').exists()).toBe(false)
    await wrapper.find('[data-testid="flow-row-2026-10-01"]').trigger('click')
    await vi.waitFor(() =>
      expect(useRoute().query).toMatchObject({ from: '2026-10-01', to: '2026-10-31', range: '6m' }),
    )
    expect(useRoute().path).toBe('/analysis/flow')
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="flow-month-card"]').exists()).toBe(true),
    )
    expect(
      wrapper.find('[data-testid="flow-row-2026-10-01"]').attributes('data-selected'),
    ).toBeDefined()
    expect(
      wrapper.find('[data-testid="flow-row-2026-11-01"]').attributes('data-selected'),
    ).toBeUndefined()
    expect(wrapper.find('[data-testid="flow-month-card"]').text()).toContain('Oktober 2026')
    const link = wrapper.find('[data-testid="flow-month-bookings"]').attributes('href')!
    expect(link).toContain('/transactions')
    expect(link).toContain('from=2026-10-01')
    expect(link).toContain('to=2026-10-31')
    expect(link).toContain('accounts=g1')
  })

  it('card: month figures, prior-year change, and sums for several months', async () => {
    const one = await mountSuspended(FlowMonthCard, {
      props: {
        label: 'Oktober 2026',
        from: '2026-10-01',
        to: '2026-10-31',
        months: [flow.months[0]!],
      },
    })
    expect(one.find('[data-testid="flow-month-income"]').text()).toContain('1.200,00')
    expect(one.find('[data-testid="flow-month-consumption"]').text()).toContain('1.000,00')
    expect(one.find('[data-testid="flow-month-saldo"]').text()).toContain('150,00')
    expect(one.find('[data-testid="flow-month-yoy"]').text()).toContain('+6,4')
    const two = await mountSuspended(FlowMonthCard, {
      props: { label: 'Q4 2026', from: '2026-10-01', to: '2026-12-31', months: flow.months },
    })
    expect(two.find('[data-testid="flow-month-income"]').text()).toContain('2.400,00')
    expect(two.find('[data-testid="flow-month-yoy"]').text()).toBe('–')
  })
})
