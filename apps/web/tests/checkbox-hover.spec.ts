import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { UCheckbox } from '#components'

describe('checkbox hover (018 T028)', () => {
  it('every labelled checkbox gets the hover row and ring classes', async () => {
    const wrapper = await mountSuspended(UCheckbox, { props: { label: 'Girokonto' } })
    const root = wrapper.find('[data-slot="root"]')
    expect(root.classes()).toContain('group/checkbox')
    expect(root.classes()).toContain('hover:bg-(--app-card-hover)')
    const base = wrapper.find('[data-slot="base"]')
    expect(base.classes()).toContain('group-hover/checkbox:ring-2')
    // The theme's focus ring stays.
    expect(base.classes().some((name) => name.startsWith('focus-visible:'))).toBe(true)
  })
})
