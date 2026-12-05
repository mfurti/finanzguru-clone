import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisInterest } from '@finance/shared'
import InterestPage from '~/pages/analysis/interest.vue'

const categories = {
  interest: { id: 'z', name: 'Einnahmen › Zinsen' },
  fees: { id: 'k', name: 'Bank und Kredit › Kontoführung' },
  creditInterest: { id: 'd', name: 'Bank und Kredit › Kreditzinsen' },
}
let data: AnalysisInterest = { categories, years: [], feeAccounts: [] }
registerEndpoint('/api/accounts', () => [])
registerEndpoint('/api/account-analysis/interest', () => data)

describe('Analyse › Zinsen & Gebühren (018 T026)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
  })

  it('explains the empty state with the categories', async () => {
    const wrapper = await mountSuspended(InterestPage, { route: '/analysis/interest' })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="interest-empty"]').exists()).toBe(true),
    )
    expect(wrapper.text()).toContain('Einnahmen › Zinsen')
  })

  it('lists years and accounts with fees', async () => {
    data = {
      categories,
      years: [
        {
          year: 2026,
          interestCents: 10440,
          feesCents: 3540,
          creditInterestCents: 412,
          netCents: 6488,
        },
      ],
      feeAccounts: [{ id: 'g1', name: 'Giro', feesCents: 3540 }],
    }
    clearNuxtData()
    const wrapper = await mountSuspended(InterestPage, { route: '/analysis/interest' })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="interest-table"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="interest-table"]').text()).toContain('+64,88')
    expect(wrapper.find('[data-testid="fee-accounts"]').text()).toContain('Giro')
  })
})
