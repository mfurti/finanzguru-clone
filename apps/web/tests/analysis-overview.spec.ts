import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AnalysisOverview } from '@finance/shared'
import OverviewPage from '~/pages/analysis/index.vue'
import AccountSplitCard from '~/components/account-analysis/AccountSplitCard.vue'
import AnalysisKpis from '~/components/account-analysis/AnalysisKpis.vue'

// UTooltip needs UApp's TooltipProvider, which a single-component mount lacks.
const global = { stubs: { InfoTooltip: true } }

const overview: AnalysisOverview = {
  accounts: [
    { id: 'g1', name: 'Giro', type: 'checking', balanceCents: 303015 },
    { id: 's1', name: 'Tagesgeld', type: 'savings', balanceCents: 522000 },
  ],
  totalCents: 825015,
  changeCents: 124030,
  avgIncomeCents: 118000,
  avgConsumptionCents: 107664,
  savingsRate: '0.087593',
  reserveMonths: '7.7',
  expectedMonthEndCents: null,
  period: null,
  history: [
    { date: '2026-12-01', totalCents: 800000, byAccount: { g1: 300000, s1: 500000 } },
    { date: '2026-12-02', totalCents: 825015, byAccount: { g1: 303015, s1: 522000 } },
  ],
}

let accounts: { id: string; name: string; type: string; isHidden: boolean; archivedAt: null }[] = []
registerEndpoint('/api/accounts', () => accounts)
registerEndpoint('/api/account-analysis/overview', () => overview)

describe('Analyse › Überblick (018 T006)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    useState('start-page-applied').value = true
    accounts = [
      { id: 'g1', name: 'Giro', type: 'checking', isHidden: false, archivedAt: null },
      { id: 's1', name: 'Tagesgeld', type: 'savings', isHidden: false, archivedAt: null },
    ]
  })

  it('shows the key figures', async () => {
    const wrapper = await mountSuspended(AnalysisKpis, { props: { data: overview }, global })
    const text = (id: string) => wrapper.find(`[data-testid="${id}"]`).text()
    expect(text('kpi-total')).toContain('8.250,15')
    expect(text('kpi-change')).toContain('+1.240,30')
    expect(text('kpi-income')).toContain('1.180,00')
    expect(text('kpi-consumption')).toContain('1.076,64')
    expect(text('kpi-savings-rate')).toContain('8,76')
    expect(text('kpi-reserve')).toContain('7,7 Monate')
    expect(text('kpi-month-end')).toContain('–')
  })

  it('sets the account filter from the split', async () => {
    const wrapper = await mountSuspended(AccountSplitCard, {
      props: { data: overview },
      route: '/analysis',
    })
    expect(wrapper.text()).toContain('Tagesgeld')
    await wrapper.find('[data-testid="account-split-s1"]').trigger('click')
    await vi.waitFor(() => expect(useRoute().query.accounts).toBe('s1'))
  })

  it('renders tiles, chart and split on the page', async () => {
    const wrapper = await mountSuspended(OverviewPage, { route: '/analysis', global })
    await flushPromises()
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="analysis-kpis"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="balance-chart"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="balance-legend"]').text()).toContain('Summe')
    expect(wrapper.find('[data-testid="account-split"]').exists()).toBe(true)
  })

  it('explains the empty state without bank accounts', async () => {
    accounts = [{ id: 'd1', name: 'Depot', type: 'depot', isHidden: false, archivedAt: null }]
    clearNuxtData('accounts')
    const wrapper = await mountSuspended(OverviewPage, { route: '/analysis', global })
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="analysis-empty"]').exists()).toBe(true),
    )
    expect(wrapper.find('[data-testid="analysis-kpis"]').exists()).toBe(false)
  })

  describe('period mode (019 T006)', () => {
    const month: AnalysisOverview = {
      ...overview,
      period: {
        from: '2026-11-01',
        to: '2026-11-30',
        incomeCents: 250000,
        consumptionCents: 180050,
        savedCents: 30000,
        saldoCents: 39950,
        savingsRate: '0.2798',
        months: 1,
        avgIncomeCents: 250000,
        avgConsumptionCents: 180050,
      },
      history: [
        { date: '2026-11-01', totalCents: 800000, byAccount: { g1: 300000, s1: 500000 } },
        { date: '2026-11-30', totalCents: 825015, byAccount: { g1: 303015, s1: 522000 } },
      ],
    }

    it('shows the sums of a month without averages and month end', async () => {
      const wrapper = await mountSuspended(AnalysisKpis, { props: { data: month }, global })
      const text = (id: string) => wrapper.find(`[data-testid="${id}"]`).text()
      expect(text('kpi-total')).toContain('30.11.2026')
      expect(text('kpi-income')).toContain('2.500,00')
      expect(text('kpi-income')).not.toContain('Ø')
      expect(text('kpi-consumption')).toContain('1.800,50')
      expect(text('kpi-saved')).toContain('300,00')
      expect(text('kpi-savings-rate')).toContain('27,98')
      expect(wrapper.find('[data-testid="kpi-avg-income"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="kpi-month-end"]').exists()).toBe(false)
    })

    it('adds the averages for a quarter', async () => {
      const quarter: AnalysisOverview = {
        ...month,
        period: { ...month.period!, months: 3, avgIncomeCents: 83333, avgConsumptionCents: 60017 },
      }
      const wrapper = await mountSuspended(AnalysisKpis, { props: { data: quarter }, global })
      expect(wrapper.find('[data-testid="kpi-avg-income"]').text()).toContain('833,33')
      expect(wrapper.find('[data-testid="kpi-avg-consumption"]').text()).toContain('600,17')
    })
  })
})
