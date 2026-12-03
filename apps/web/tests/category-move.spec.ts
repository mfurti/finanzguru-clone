import type { CategoryNode } from '@finance/shared'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError, defineEventHandler, getRouterParam } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import CategoryTree from '~/components/settings/CategoryTree.vue'

const node = (
  id: string,
  name: string,
  kind: 'income' | 'expense',
  color: string,
  children: CategoryNode[] = [],
  parentId: string | null = null,
): CategoryNode => ({ id, parentId, name, kind, color, icon: 'tag', isDefault: false, children })

const tree: CategoryNode[] = [
  node('wohnen', 'Lebenshaltung', 'expense', 'emerald', [
    node('handy', 'Handy', 'expense', 'emerald', [], 'wohnen'),
    node('dup', 'Sonstige', 'expense', 'emerald', [], 'wohnen'),
  ]),
  node('freizeit', 'Freizeit', 'expense', 'orange', [
    node('sonst', 'Sonstige', 'expense', 'orange', [], 'freizeit'),
  ]),
  node('einnahmen', 'Einnahmen', 'income', 'green', [
    node('gehalt', 'Gehalt', 'income', 'green', [], 'einnahmen'),
  ]),
]

const moves: { id: string | undefined }[] = []
registerEndpoint('/api/categories/handy/move', {
  method: 'POST',
  handler: defineEventHandler((event) => {
    moves.push({ id: getRouterParam(event, 'id') ?? 'handy' })
    return tree
  }),
})
registerEndpoint('/api/categories/dup/move', {
  method: 'POST',
  handler: defineEventHandler(() => {
    throw createError({
      statusCode: 409,
      statusMessage: 'In dieser Kategorie gibt es schon Sonstige',
    })
  }),
})

async function chooseTarget(
  wrapper: Awaited<ReturnType<typeof mountSuspended>>,
  rowIndex: number,
  label: string,
) {
  await wrapper.findAll('[data-testid="category-move"]')[rowIndex]!.trigger('click')
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll('[role="menuitem"]')].some((item) =>
        item.textContent?.includes(label),
      ),
    ).toBe(true),
  )
  // Menus of earlier tests may still be in the document: take the one opened last.
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    .filter((entry) => entry.textContent?.includes(label))
    .at(-1)!
  item.click()
}

describe('CategoryTree (016 US5)', () => {
  it('separates main categories with a divider, none after the last', async () => {
    const wrapper = await mountSuspended(CategoryTree, { props: { tree } })
    const groups = wrapper.findAll('[data-testid="category-group"]')
    expect(groups).toHaveLength(3)
    for (const group of groups) expect(group.classes()).toContain('border-b')
    expect(groups.at(-1)!.classes()).toContain('last:border-b-0')
  })

  it('moves a subcategory with "Verschieben nach…" and reports the change', async () => {
    const wrapper = await mountSuspended(CategoryTree, { props: { tree } })
    await chooseTarget(wrapper, 0, 'Freizeit')
    await vi.waitFor(() => expect(moves).toHaveLength(1))
    await vi.waitFor(() => expect(wrapper.emitted('changed')).toBeTruthy())
  })

  it('asks before a move changes the kind', async () => {
    moves.length = 0
    const wrapper = await mountSuspended(CategoryTree, { props: { tree } })
    await chooseTarget(wrapper, 0, 'Einnahmen')
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="category-kind-change"]')?.textContent).toContain(
        'Einnahmen',
      ),
    )
    expect(moves).toHaveLength(0)
    document.querySelector<HTMLElement>('[data-testid="category-move-confirm"]')!.click()
    await vi.waitFor(() => expect(moves).toHaveLength(1))
  })

  it('shows the API message when the name already exists in the target', async () => {
    const wrapper = await mountSuspended(CategoryTree, { props: { tree } })
    await chooseTarget(wrapper, 1, 'Freizeit')
    await vi.waitFor(() =>
      expect(useToast().toasts.value.map((toast) => toast.title)).toContain(
        'In dieser Kategorie gibt es schon Sonstige',
      ),
    )
    expect(wrapper.emitted('changed')).toBeFalsy()
  })
})
