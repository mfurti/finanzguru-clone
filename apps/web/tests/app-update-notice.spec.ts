import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import AppUpdateNotice from '~/components/common/AppUpdateNotice.vue'

/** The PWA module's runtime object, faked (the module is off in component tests). */
function fakePwa(needRefresh: boolean) {
  const pwa = reactive({ needRefresh, updateServiceWorker: vi.fn(async () => undefined) })
  ;(useNuxtApp() as unknown as { $pwa?: unknown }).$pwa = pwa
  return pwa
}

describe('AppUpdateNotice (016 US2)', () => {
  afterEach(() => {
    delete (useNuxtApp() as unknown as { $pwa?: unknown }).$pwa
  })

  it('shows nothing without a new version or without the PWA module', async () => {
    expect(
      (await mountSuspended(AppUpdateNotice)).find('[data-testid="app-update-notice"]').exists(),
    ).toBe(false)
    fakePwa(false)
    expect(
      (await mountSuspended(AppUpdateNotice)).find('[data-testid="app-update-notice"]').exists(),
    ).toBe(false)
  })

  it('offers "Neu laden" for a new version and switches only on click', async () => {
    const pwa = fakePwa(true)
    const wrapper = await mountSuspended(AppUpdateNotice)
    const notice = wrapper.get('[data-testid="app-update-notice"]')
    expect(notice.text()).toContain('Neue Version verfügbar')
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="app-update-reload"]').trigger('click')
    await nextTick()
    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true)
  })
})
