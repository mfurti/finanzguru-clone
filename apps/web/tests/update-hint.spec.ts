import { DEFAULT_OWNER_SETTINGS, type UpdateInfo } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import UpdateHint from '~/components/common/UpdateHint.vue'

let dismissed: string | null = null
const update = (): UpdateInfo => ({
  status: 'available',
  failed: false,
  running: '0.16.0',
  latest: {
    version: '0.16.1',
    publishedAt: '2026-12-10T18:00:00Z',
    url: 'https://github.com/owner/project/releases/tag/v0.16.1',
  },
  lastSuccessAt: '2026-12-11T06:00:00Z',
  lastAttemptAt: '2026-12-11T06:00:00Z',
  hintDismissed: dismissed === '0.16.1',
})

registerEndpoint('/api/about', () => ({
  version: '0.16.0',
  migration: 'm',
  databaseBytes: 1,
  sources: [],
  update: update(),
}))
registerEndpoint('/api/settings', {
  method: 'PATCH',
  // The only PATCH the hint sends is the dismissed version.
  handler: () => {
    dismissed = '0.16.1'
    return { ...DEFAULT_OWNER_SETTINGS, updateHintDismissed: dismissed }
  },
})

describe('UpdateHint (016 US3)', () => {
  it('appears once for a new version and stays hidden after dismissing it', async () => {
    const wrapper = await mountSuspended(UpdateHint)
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="update-hint"]').text()).toContain('0.16.1'),
    )
    await wrapper.get('button[aria-label="Hinweis ausblenden"]').trigger('click')
    await vi.waitFor(() => expect(dismissed).toBe('0.16.1'))
    await vi.waitFor(() => expect(wrapper.find('[data-testid="update-hint"]').exists()).toBe(false))
  })
})
