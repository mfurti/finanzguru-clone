import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContractReminderBanner from '~/components/contracts/ContractReminderBanner.vue'

let reminders = [
  { contractId: 'c1', name: 'Mobilfunk', endDate: '2027-01-31', cancellableBy: '2026-12-31' },
]
registerEndpoint('/api/contracts/reminders', () => reminders)
const { calls } = vi.hoisted(() => ({ calls: [] as string[] }))
mockNuxtImport('apiFetch', () => async (url: string) => {
  calls.push(url)
  reminders = []
  return null
})

describe('contract reminder banner (018 T016)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
  })

  it('shows a due reminder and hides it after dismissing', async () => {
    const wrapper = await mountSuspended(ContractReminderBanner, { route: '/' })
    await flushPromises()
    expect(wrapper.text()).toContain('Mobilfunk: kündbar bis 31.12.2026')
    expect(wrapper.text()).toContain('31.01.2027')
    await wrapper.find('[data-testid="contract-reminder-dismiss-c1"]').trigger('click')
    await vi.waitFor(() => expect(calls).toContain('/api/contracts/c1/reminder/dismiss'))
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="contract-reminders"]').exists()).toBe(false),
    )
  })
})
