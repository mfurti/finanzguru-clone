import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import DonutChart from '~/components/common/DonutChart.vue'

/** 016 T018: every chart with a readout uses the touch behaviour. */
const CHARTS = [
  'components/accounts/AccountDetail.vue',
  'components/analysis/CompareChart.vue',
  'components/analysis/ReturnViews.vue',
  'components/budget/CashflowBars.vue',
  'components/budget/MonthBars.vue',
  'components/budget/SankeyChart.vue',
  'components/common/DonutChart.vue',
  'components/dashboard/NetWorthChart.vue',
  'components/dividends/DividendHistory.vue',
  'components/investments/PerformanceChart.vue',
  'pages/investments/[instrumentId].vue',
]

describe('charts by finger (016 US4)', () => {
  it('a mounted chart carries the touch class', async () => {
    const wrapper = await mountSuspended(DonutChart, {
      props: { items: [{ key: 'a', value: 1, color: '#6366f1', label: 'A' }] },
    })
    expect(wrapper.get('svg[role="img"]').classes()).toContain('chart-touch')
  })

  it('every chart container uses v-chart-touch', () => {
    const appDir = join(__dirname, '../app')
    for (const file of CHARTS) {
      const source = readFileSync(join(appDir, file), 'utf8')
      const containers = (source.match(/<VisXYContainer\b/g) ?? []).length
      const touched = (source.match(/v-chart-touch/g) ?? []).length
      expect(touched, file).toBeGreaterThanOrEqual(Math.max(1, containers))
    }
  })
})
