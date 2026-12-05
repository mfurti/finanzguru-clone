import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContractFormModal from '~/components/contracts/ContractFormModal.vue'

/** Body of the last apiFetch call. */
const { sent } = vi.hoisted(() => ({ sent: { body: null as Record<string, unknown> | null } }))
mockNuxtImport(
  'apiFetch',
  () =>
    async (_url: string, options: { body?: Record<string, unknown> } = {}) => {
      sent.body = options.body ?? null
      return { id: 'new', ...options.body }
    },
)
registerEndpoint('/api/accounts', () => [
  { id: 'g1', name: 'Giro', type: 'checking', isHidden: false, archivedAt: null },
  { id: 'd1', name: 'Depot', type: 'depot', isHidden: false, archivedAt: null },
])

describe('contract form (018 T015)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    sent.body = null
    document.body.innerHTML = ''
  })

  it('prefills from a suggestion, previews the dates and saves', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'))
    const wrapper = await mountSuspended(ContractFormModal, {
      props: {
        open: false,
        prefill: {
          counterparty: 'Demo Mobilfunk GmbH',
          area: 'telecom',
          amountCents: 1499,
          interval: 'monthly',
          startDate: '2025-02-01',
        },
      },
    })
    await wrapper.setProps({ open: true })
    await flushPromises()
    const body = document.body
    const input = (id: string) =>
      body.querySelector<HTMLInputElement>(
        `[data-testid="${id}"] input, input[data-testid="${id}"]`,
      )!
    expect(input('contract-counterparty').value).toBe('Demo Mobilfunk GmbH')
    expect(input('contract-name').value).toBe('Demo Mobilfunk GmbH')
    // Without a minimum term the contract ends every month.
    await vi.waitFor(() =>
      expect(body.querySelector('[data-testid="contract-preview"]')?.textContent).toContain(
        'Vertragsende 31.12.2026, kündbar bis 31.12.2026',
      ),
    )
    body.querySelector<HTMLButtonElement>('[data-testid="contract-save"]')!.click()
    await vi.waitFor(() => expect(sent.body).not.toBeNull())
    expect(sent.body).toMatchObject({
      counterparty: 'Demo Mobilfunk GmbH',
      area: 'telecom',
      amountCents: 1499,
      accountId: null,
      minimumTermMonths: null,
      noticeMonths: 0,
      renewal: 'monthly',
      renewalMonths: null,
    })
    vi.useRealTimers()
  })

  it('previews end and last day to cancel of a contract with a minimum term', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'))
    const wrapper = await mountSuspended(ContractFormModal, {
      props: {
        open: false,
        contract: {
          id: 'c1',
          name: 'Mobilfunk',
          counterparty: 'Demo Mobilfunk GmbH',
          area: 'telecom',
          amountCents: 1499,
          direction: 'out',
          interval: 'monthly',
          startDate: '2025-02-01',
          minimumTermMonths: 24,
          noticeMonths: 1,
          renewal: 'monthly',
          renewalMonths: null,
          reminderDays: 14,
        } as never,
      },
    })
    await wrapper.setProps({ open: true })
    await flushPromises()
    await vi.waitFor(() =>
      expect(
        document.body.querySelector('[data-testid="contract-preview"]')?.textContent,
      ).toContain('Vertragsende 31.01.2027, kündbar bis 31.12.2026'),
    )
    vi.useRealTimers()
  })
})
