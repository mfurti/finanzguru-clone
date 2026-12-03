import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import OfflineNotice from '~/components/common/OfflineNotice.vue'

describe('OfflineNotice (016 US2)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stays hidden while online and appears when the connection is lost', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const wrapper = await mountSuspended(OfflineNotice)
    expect(wrapper.find('[data-testid="offline-notice"]').exists()).toBe(false)

    online.mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))
    await nextTick()
    const notice = wrapper.get('[data-testid="offline-notice"]')
    expect(notice.text()).toContain('Keine Verbindung zum Server')
    expect(notice.text()).toContain('Erneut versuchen')

    online.mockReturnValue(true)
    window.dispatchEvent(new Event('online'))
    await nextTick()
    expect(wrapper.find('[data-testid="offline-notice"]').exists()).toBe(false)
  })
})
