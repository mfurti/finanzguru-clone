import { mockNuxtImport, mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContractDetail as Detail, ContractSuggestion } from '@finance/shared'
import ContractDetail from '~/components/contracts/ContractDetail.vue'
import ContractSuggestions from '~/components/contracts/ContractSuggestions.vue'

const detail: Detail = {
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
  payments: [
    {
      transactionId: 't2',
      date: '2026-11-15',
      amountCents: -1499,
      counterparty: 'x',
      mode: 'auto',
    },
    {
      transactionId: 't1',
      date: '2026-10-15',
      amountCents: -1499,
      counterparty: 'x',
      mode: 'linked',
    },
  ],
}

const { calls } = vi.hoisted(() => ({ calls: [] as [string, Record<string, unknown>][] }))
mockNuxtImport('apiFetch', () => async (url: string, options: Record<string, unknown> = {}) => {
  calls.push([url, options])
  return url === '/api/contracts/c1' && !options.method ? detail : null
})
registerEndpoint('/api/accounts', () => [])

describe('contract detail and suggestions (018 T016)', () => {
  beforeEach(() => {
    useState('session').value = { displayName: 'Test' }
    calls.length = 0
    document.body.innerHTML = ''
  })

  it('shows terms, last day to cancel and payments; unlinks and cancels', async () => {
    await mountSuspended(ContractDetail, { props: { id: 'c1', open: true } })
    await flushPromises()
    const body = document.body
    await vi.waitFor(() =>
      expect(body.querySelector('[data-testid="contract-detail-end"]')?.textContent).toContain(
        '31.12.2026',
      ),
    )
    expect(body.textContent).toContain('Vertragsende 31.01.2027')
    expect(body.textContent).toContain('teurer')
    expect(body.querySelectorAll('[data-testid="contract-payments"] li')).toHaveLength(2)

    body.querySelector<HTMLButtonElement>('[data-testid="contract-unlink-t2"]')!.click()
    await vi.waitFor(() =>
      expect(calls.some(([url]) => url === '/api/contracts/c1/links')).toBe(true),
    )
    expect(calls.find(([url]) => url === '/api/contracts/c1/links')![1]).toMatchObject({
      method: 'POST',
      body: { transactionId: 't2', mode: 'unlinked' },
    })
    body.querySelector<HTMLButtonElement>('[data-testid="contract-unlink-t1"]')!.click()
    await vi.waitFor(() =>
      expect(calls.some(([url]) => url === '/api/contracts/c1/links/t1')).toBe(true),
    )
    body.querySelector<HTMLButtonElement>('[data-testid="contract-cancel"]')!.click()
    await vi.waitFor(() =>
      expect(calls.find(([url]) => url === '/api/contracts/c1/cancel')?.[1]).toMatchObject({
        method: 'POST',
        body: { endDate: '2027-01-31' },
      }),
    )
  })

  it('offers suggestions to take over or ignore', async () => {
    const item: ContractSuggestion = {
      key: 'musik|out|monthly',
      counterparty: 'Musik GmbH',
      direction: 'out',
      interval: 'monthly',
      amountCents: 999,
      count: 5,
      firstDate: '2026-07-03',
      lastDate: '2026-11-03',
      area: 'streaming',
      categoryId: null,
      accountId: 'g1',
    }
    const wrapper = await mountSuspended(ContractSuggestions, { props: { suggestions: [item] } })
    expect(wrapper.text()).toContain('5 Zahlungen seit 03.07.2026')
    await wrapper.find('[data-testid="suggestion-accept"]').trigger('click')
    await wrapper.find('[data-testid="suggestion-dismiss"]').trigger('click')
    expect(wrapper.emitted('accept')?.[0]?.[0]).toMatchObject({ key: item.key })
    expect(wrapper.emitted('dismiss')?.[0]).toEqual([item.key])
  })
})
