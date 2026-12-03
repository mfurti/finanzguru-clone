import type { UpdateInfo } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import UpdateCard from '~/components/settings/UpdateCard.vue'

const latest = {
  version: '0.16.1',
  publishedAt: '2026-12-10T18:00:00Z',
  url: 'https://github.com/owner/project/releases/tag/v0.16.1',
}
const base: UpdateInfo = {
  status: 'available',
  failed: false,
  running: '0.16.0',
  latest,
  lastSuccessAt: '2026-12-11T06:00:00Z',
  lastAttemptAt: '2026-12-11T06:00:00Z',
  hintDismissed: false,
}

const checked = vi.fn()
registerEndpoint('/api/about/update-check', {
  method: 'POST',
  handler: () => {
    checked()
    return { ...base, status: 'current', running: '0.16.1' }
  },
})

describe('UpdateCard (016 US3)', () => {
  it('shows running and newest version, the changes link and the update steps', async () => {
    const wrapper = await mountSuspended(UpdateCard, { props: { update: base } })
    expect(wrapper.get('[data-testid="update-status"]').text()).toBe('Update verfügbar')
    expect(wrapper.get('[data-testid="update-running"]').text()).toBe('0.16.0')
    expect(wrapper.get('[data-testid="update-latest"]').text()).toContain('0.16.1')
    expect(wrapper.get('[data-testid="update-latest"]').text()).toContain('10.12.2026')
    const link = wrapper.get('[data-testid="update-release-link"]')
    expect(link.attributes('href')).toBe(latest.url)
    expect(link.attributes('target')).toBe('_blank')
    expect(wrapper.get('[data-testid="update-available-note"]').text()).toContain('Runbook')
  })

  it('"Jetzt prüfen" asks the server and passes the new state on', async () => {
    const wrapper = await mountSuspended(UpdateCard, { props: { update: base } })
    await wrapper.get('[data-testid="update-check-now"]').trigger('click')
    await vi.waitFor(() => expect(checked).toHaveBeenCalledOnce())
    await vi.waitFor(() =>
      expect(wrapper.emitted('changed')?.[0]?.[0]).toMatchObject({ status: 'current' }),
    )
  })

  it('a failed check is a quiet note with the last good date', async () => {
    const wrapper = await mountSuspended(UpdateCard, {
      props: { update: { ...base, failed: true } },
    })
    expect(wrapper.get('[data-testid="update-failed"]').text()).toContain(
      'Prüfung nicht möglich, zuletzt erfolgreich am 11.12.2026',
    )
  })

  it('switched off: no check button, no check time', async () => {
    const wrapper = await mountSuspended(UpdateCard, {
      props: { update: { ...base, status: 'off', latest: null } },
    })
    expect(wrapper.get('[data-testid="update-status"]').text()).toBe('Update-Prüfung ausgeschaltet')
    expect(wrapper.find('[data-testid="update-check-now"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="update-last-check"]').exists()).toBe(false)
  })
})
