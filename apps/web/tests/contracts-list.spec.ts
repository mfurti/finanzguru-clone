import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContractRow, ContractSummary } from '@finance/shared'
import ContractsPage from '~/pages/analysis/contracts.vue'
import ContractsTable from '~/components/contracts/ContractsTable.vue'

const row = (patch: Partial<ContractRow>): ContractRow => ({
  id: 'c1',
  source: 'contract',
  insuranceId: null,
  insuranceType: null,
  name: 'Mobilfunk',
  counterparty: 'Demo Mobilfunk GmbH',
  area: 'telecom',
  categoryId: null,
  amountCents: 1499,
  direction: 'out',
  interval: 'monthly',
  accountId: null,
  startDate: '2025-02-01',
  minimumTermMonths: 24,
  noticeMonths: 1,
  renewal: 'monthly',
  renewalMonths: null,
  contractNumber: null,
  note: null,
  reminderDays: 14,
  cancelledAt: null,
  endDate: null,
  status: 'active',
  monthlyCents: 1499,
  nextPaymentDate: '2026-12-15',
  contractEnd: { endDate: '2027-01-31', cancellableBy: '2026-12-31' },
  priceChange: { fromCents: 1299, toCents: 1499, date: '2026-10-15' },
  ...patch,
})
const rows = [
  row({}),
  row({
    id: 'insurance:i1',
    source: 'insurance',
    insuranceId: 'i1',
    insuranceType: 'liability',
    name: 'Demo Haftpflicht AG',
    area: 'insurance',
    interval: 'annual',
    amountCents: 5820,
    monthlyCents: 485,
    contractEnd: null,
    priceChange: null,
  }),
]
const summary: ContractSummary = {
  monthlyCents: 1984,
  yearlyCents: 23808,
  incomeShare: '0.0168',
  cancellableSoon: 1,
  byArea: [
    { area: 'telecom', monthlyCents: 1499 },
    { area: 'insurance', monthlyCents: 485 },
  ],
}
registerEndpoint('/api/contracts', () => rows)
registerEndpoint('/api/contracts/summary', () => summary)
registerEndpoint('/api/accounts', () => [])

describe('Analyse › Verträge (018 T015)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
  })

  it('shows rows with price change, cancellable-by and the insurance badge', async () => {
    const wrapper = await mountSuspended(ContractsTable, { props: { rows } })
    const first = wrapper.find('[data-testid="contract-row-c1"]').text()
    expect(first).toContain('Mobilfunk')
    expect(first).toContain('teurer')
    expect(first).toContain('31.12.2026')
    expect(first).toContain('15.12.2026')
    const insurance = wrapper.find('[data-testid="contract-row-insurance:i1"]')
    expect(insurance.text()).toContain('Haftpflicht')
    expect(insurance.find('[data-testid="contract-insurance-badge"]').exists()).toBe(true)
    expect(insurance.text()).toContain('4,85')
  })

  it('opens own contracts but sends insurance rows to Versicherung', async () => {
    const wrapper = await mountSuspended(ContractsTable, {
      props: { rows },
      route: '/analysis/contracts',
    })
    await wrapper.find('[data-testid="contract-row-c1"]').trigger('click')
    expect(wrapper.emitted('open')?.[0]?.[0]).toMatchObject({ id: 'c1' })
    await wrapper.find('[data-testid="contract-row-insurance:i1"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().path).toBe('/insurance'))
  })

  it('renders totals, areas and tabs on the page', async () => {
    const wrapper = await mountSuspended(ContractsPage, { route: '/analysis/contracts' })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="contracts-summary"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="contracts-summary"]').text()).toContain('19,84')
    expect(wrapper.find('[data-testid="contracts-areas"]').text()).toContain('Mobilfunk & Internet')
    expect(wrapper.find('[data-testid="contracts-tabs"]').text()).toContain('Gekündigt')
  })
})
