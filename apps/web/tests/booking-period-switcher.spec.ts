import { DEFAULT_OWNER_SETTINGS } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import BookingPeriodSwitcher from '~/components/transactions/BookingPeriodSwitcher.vue'

registerEndpoint('/api/settings', () => DEFAULT_OWNER_SETTINGS)

async function mountAt(query: Record<string, string>) {
  useState('session').value = { displayName: 'Test' }
  useState('start-page-applied').value = true
  useState('owner-settings').value = { ...DEFAULT_OWNER_SETTINGS }
  const wrapper = await mountSuspended(BookingPeriodSwitcher, {
    route: { path: '/transactions', query },
  })
  await flushPromises()
  return wrapper
}
const text = (wrapper: Awaited<ReturnType<typeof mountAt>>, id: string) =>
  wrapper.find(`[data-testid="booking-period-${id}"]`).text()
const disabled = (wrapper: Awaited<ReturnType<typeof mountAt>>, id: string) =>
  wrapper.find(`[data-testid="booking-period-${id}"]`).attributes('disabled') !== undefined

describe('transactions period switcher (017 T005)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('shows "Alle Buchungen" without dates, with "Alle" disabled', async () => {
    const wrapper = await mountAt({})
    expect(text(wrapper, 'label')).toBe('Alle Buchungen')
    expect(text(wrapper, 'range')).toBe('')
    expect(disabled(wrapper, 'all')).toBe(true)
    expect(disabled(wrapper, 'current')).toBe(false)
  })

  it('names a month with its range', async () => {
    const wrapper = await mountAt({ from: '2026-11-01', to: '2026-11-30' })
    expect(text(wrapper, 'label')).toBe('November 2026')
    expect(text(wrapper, 'range')).toBe('01.11. – 30.11.2026')
    expect(text(wrapper, 'current')).toBe('Aktueller Monat')
    expect(disabled(wrapper, 'next')).toBe(false)
    expect(disabled(wrapper, 'all')).toBe(false)
  })

  it('disables next and current on the current month', async () => {
    const wrapper = await mountAt({ from: '2026-12-01', to: '2026-12-31' })
    expect(disabled(wrapper, 'next')).toBe(true)
    expect(disabled(wrapper, 'current')).toBe(true)
  })

  it('shows a custom and an open range', async () => {
    let wrapper = await mountAt({ from: '2026-11-03', to: '2026-11-17' })
    expect(text(wrapper, 'label')).toBe('Eigener Zeitraum')
    expect(text(wrapper, 'range')).toBe('03.11. – 17.11.2026')
    wrapper = await mountAt({ from: '2026-11-03' })
    expect(text(wrapper, 'range')).toBe('ab 03.11.2026')
    wrapper = await mountAt({ to: '2026-11-17' })
    expect(text(wrapper, 'range')).toBe('bis 17.11.2026')
  })

  it('"Alle" clears the period', async () => {
    const wrapper = await mountAt({ from: '2026-11-01', to: '2026-11-30' })
    await wrapper.find('[data-testid="booking-period-all"]').trigger('click')
    await vi.waitFor(() => expect(text(wrapper, 'label')).toBe('Alle Buchungen'))
    expect(useRoute().query.from).toBeUndefined()
  })
})
