import { DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { useBookingPeriod } from '~/composables/useBookingPeriod'

let period!: ReturnType<typeof useBookingPeriod>
const Probe = defineComponent({
  setup() {
    period = useBookingPeriod()
    return () => null
  },
})

let budgetMonthStart = 1
registerEndpoint('/api/settings', () => ({ ...DEFAULT_OWNER_SETTINGS, budgetMonthStart }))

async function mountAt(query: Record<string, string>, startDay = 1) {
  budgetMonthStart = startDay
  // Logged in, start page already applied: the auth middleware lets the navigation through.
  useState('session').value = { displayName: 'Test' }
  useState('start-page-applied').value = true
  useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS, budgetMonthStart: startDay }
  await mountSuspended(Probe, { route: { path: '/transactions', query } })
  await flushPromises()
}
const query = () => useRoute().query

describe('useBookingPeriod (017 T004)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('reads "Alle" without dates and a named month from exact bounds', async () => {
    await mountAt({})
    expect(period.kind.value).toBe('all')
    await mountAt({ from: '2026-11-01', to: '2026-11-30' })
    expect(period.kind.value).toBe('period')
    expect(period.granularity.value).toBe('month')
    expect(period.bounds.value?.label).toBe('November 2026')
    expect(period.isCurrent.value).toBe(false)
  })

  it('reads a custom range', async () => {
    await mountAt({ from: '2026-11-03', to: '2026-11-17' })
    expect(period.kind.value).toBe('custom')
    await period.previous()
    await flushPromises()
    expect(query()).toMatchObject({ from: '2026-10-01', to: '2026-10-31' })
  })

  it('steps, jumps to the current month and stops after it', async () => {
    await mountAt({ from: '2026-11-01', to: '2026-11-30' })
    await period.next()
    await flushPromises()
    expect(query()).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
    expect(period.isCurrent.value).toBe(true)
    expect(period.nextDisabled.value).toBe(true)
    await period.previous()
    await period.previous()
    await flushPromises()
    expect(query()).toMatchObject({ from: '2026-10-01', to: '2026-10-31' })
    await period.current()
    await flushPromises()
    expect(query()).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('follows a budget month start of 25 like the budget', async () => {
    await mountAt({}, 25)
    await period.current()
    await flushPromises()
    expect(query()).toMatchObject({ from: '2026-11-25', to: '2026-12-24' })
    expect(period.bounds.value?.label).toBe('Dezember 2026')
    // Calendar bounds are a custom range with this start day.
    await mountAt({ from: '2026-11-01', to: '2026-11-30' }, 25)
    expect(period.kind.value).toBe('custom')
  })

  it('"Alle" clears both dates', async () => {
    await mountAt({ from: '2026-11-01', to: '2026-11-30', review: 'unreviewed' })
    await period.all()
    await flushPromises()
    expect(query().from).toBeUndefined()
    expect(query().to).toBeUndefined()
    expect(query().review).toBe('unreviewed')
  })
})
