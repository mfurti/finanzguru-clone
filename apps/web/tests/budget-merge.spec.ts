import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import CategoryList from '~/components/budget/CategoryList.vue'
import BudgetSection from '~/pages/budget.vue'
import BudgetsRedirect from '~/pages/budget/budgets.vue'

registerEndpoint('/api/settings', () => DEFAULT_OWNER_SETTINGS)
registerEndpoint('/api/categories', () => [])
registerEndpoint('/api/cashflow/categories', () => ({
  totalCents: 140000,
  count: 3,
  items: [
    { categoryId: 'wohnen', name: 'Wohnen', totalCents: 42000, count: 1 },
    { categoryId: 'essen', name: 'Lebensmittel', totalCents: 18640, count: 2 },
    { categoryId: 'freizeit', name: 'Freizeit', totalCents: 9410, count: 3 },
  ],
}))
const figures = (limitCents: number, spentCents: number) => ({
  limitCents,
  spentCents,
  ratio: String(spentCents / limitCents),
  diffCents: limitCents - spentCents,
})
registerEndpoint('/api/budgets/overview', () => ({
  period: '2026-12',
  rows: [
    {
      id: 'b1',
      categoryId: 'essen',
      name: 'Lebensmittel',
      icon: 'tag',
      color: 'green',
      ...figures(25000, 18640),
    },
    {
      id: 'b2',
      categoryId: 'freizeit',
      name: 'Freizeit',
      icon: 'tag',
      color: 'red',
      ...figures(8000, 9410),
    },
  ],
  total: figures(33000, 28050),
  series: [],
}))

describe('Budget › Kategorien & Budgets (018 T022)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS }
  })

  it('shows the budget of a category or offers to set one', async () => {
    const wrapper = await mountSuspended(CategoryList, { route: '/budget' })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="budget-progress-essen"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="budget-progress-essen"]').text()).toContain('von 250,00')
    expect(wrapper.find('[data-testid="budget-progress-freizeit"]').classes()).toBeTruthy()
    expect(wrapper.find('[data-testid="budget-progress-freizeit"] .text-error').exists()).toBe(true)
    expect(wrapper.find('[data-testid="budget-set-wohnen"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="budget-set-essen"]').exists()).toBe(false)
  })

  it('lists only "Kategorien & Budgets" and "Sankey" in the navigation', async () => {
    const wrapper = await mountSuspended(BudgetSection, { route: '/budget/sankey' })
    const text = wrapper.find('[data-testid="section-nav"]').text()
    expect(text).toContain('Kategorien & Budgets')
    expect(text).toContain('Sankey')
    expect(wrapper.find('[data-testid="section-nav-budgets"]').exists()).toBe(false)
  })

  // The budget period lives in shared state (useBudgetPeriod), so it survives the redirect.
  it('redirects the old Budgets address', async () => {
    await mountSuspended(BudgetsRedirect, { route: '/budget/budgets' })
    await vi.waitFor(() => expect(useRoute().path).toBe('/budget'))
  })
})
