import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError, defineEventHandler } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import ScalableCard from '~/components/import/ScalableCard.vue'

const source = {
  id: 'scalable_mcp',
  kind: 'scalable_mcp',
  status: 'needs_reauth',
  displayName: 'Scalable Capital',
  lastSyncAt: null,
  lastError: null,
  lastRun: null,
  dailySync: false,
}

registerEndpoint('/api/sources/scalable/connect', {
  method: 'POST',
  // A server: Scalable forwards to a loopback address this browser cannot open.
  handler: () => ({
    connected: false,
    authorizationUrl: 'https://login.scalable.example/authorize?x=1',
    redirectOrigin: 'http://127.0.0.1:9',
  }),
})
let attempts = 0
const completed = vi.fn()
registerEndpoint('/api/sources/scalable/complete', {
  method: 'POST',
  handler: defineEventHandler(() => {
    attempts += 1
    if (attempts === 1) {
      throw createError({
        statusCode: 400,
        statusMessage:
          'Das ist nicht die Adresse, auf die Scalable nach der Anmeldung weiterleitet.',
      })
    }
    completed()
    return { connected: true }
  }),
})

describe('ScalableCard login on a server (015 T018)', () => {
  it('guides through the paste step and explains a wrong address', async () => {
    const wrapper = await mountSuspended(ScalableCard, { props: { source } })
    await wrapper.get('[data-testid="scalable-connect"]').trigger('click')
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="scalable-paste"]').exists()).toBe(true),
    )
    expect(wrapper.get('[data-testid="scalable-paste-open"]').attributes('href')).toBe(
      'https://login.scalable.example/authorize?x=1',
    )
    expect(wrapper.get('[data-testid="scalable-paste-open"]').attributes('target')).toBe('_blank')

    const input = wrapper.get('input[data-testid="scalable-paste-input"]')
    await input.setValue('https://falsch.example/')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="scalable-paste-error"]').text()).toMatch(
        /nicht die Adresse/,
      ),
    )

    await input.setValue('http://127.0.0.1:9/api/sources/scalable/callback?code=c&state=s')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(completed).toHaveBeenCalledTimes(1))
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="scalable-paste"]').exists()).toBe(false),
    )
    expect(wrapper.emitted('changed')).toBeTruthy()
  })
})
