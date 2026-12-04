import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AnalysisSection from '~/pages/analysis.vue'
import AnalysisToolbar from '~/components/account-analysis/AnalysisToolbar.vue'
import { useAnalysisQuery } from '~/composables/useAnalysisQuery'

registerEndpoint('/api/accounts', () => [
  { id: 'd1', name: 'Depot', type: 'depot', isHidden: false, archivedAt: null },
  { id: 'g1', name: 'Giro', type: 'checking', isHidden: false, archivedAt: null },
  { id: 's1', name: 'Tagesgeld', type: 'savings', isHidden: false, archivedAt: null },
])

describe('Analyse section (018 T005)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
  })

  it('keeps accounts and range in the navigation links', async () => {
    const wrapper = await mountSuspended(AnalysisSection, {
      route: { path: '/analysis', query: { accounts: 'g1', range: '3y', other: 'x' } },
    })
    const link = wrapper.find('[data-testid="section-nav-overview"]')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toContain('accounts=g1')
    expect(link.attributes('href')).toContain('range=3y')
    expect(link.attributes('href')).not.toContain('other=')
  })

  it('switches the range in the address', async () => {
    const wrapper = await mountSuspended(AnalysisToolbar, { route: '/analysis' })
    await wrapper.find('[data-testid="analysis-range-6m"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().query.range).toBe('6m'))
    await wrapper.find('[data-testid="analysis-range-1y"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().query.range).toBeUndefined())
  })

  it('uses only bank accounts of the selection', async () => {
    const Probe = defineComponent({
      setup() {
        const { accountsParam, bankAccounts } = useAnalysisQuery()
        return () => h('p', `${accountsParam.value ?? 'all'}|${bankAccounts.value.length}`)
      },
    })
    let wrapper = await mountSuspended(Probe, {
      route: { path: '/analysis', query: { accounts: 'd1,s1' } },
    })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toBe('s1|2'))
    wrapper = await mountSuspended(Probe, {
      route: { path: '/analysis', query: { accounts: 'd1' } },
    })
    await vi.waitFor(() => expect(wrapper.text()).toBe('all|2'))
  })
})
