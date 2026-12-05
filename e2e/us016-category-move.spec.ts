import { expect, test, type Page } from '@playwright/test'
import type { CategoryNode } from '@finance/shared'

/**
 * 016 US5: move a subcategory to another main category by "Verschieben nach…" and back by
 * dragging (desktop) or the menu (mobile), so the shared E2E data end as they started.
 */
async function categories(page: Page): Promise<CategoryNode[]> {
  return (await page.request.get('/api/categories')).json()
}

function group(page: Page, name: string) {
  return page.getByTestId('category-group').filter({
    has: page.locator('> div', { hasText: new RegExp(`^\\s*${name}\\s*$`) }),
  })
}

async function moveByMenu(page: Page, child: string, target: string): Promise<void> {
  const row = page.locator('[data-subcategory]', { hasText: child }).first()
  await row.getByTestId('category-move').click()
  await page.getByRole('menuitem', { name: target, exact: true }).click()
}

test('a subcategory moves to another category and back, keeping its bookings (Q11)', async ({
  page,
}) => {
  const before = await categories(page)
  // An expense category with at least two subcategories and an expense neighbour in the list,
  // so source and target fit on one screen for dragging (018 added "Bank und Kredit ›
  // Kreditzinsen", whose neighbour is the income category).
  const neighbour = (node: CategoryNode) => {
    const index = before.indexOf(node)
    return [before[index + 1], before[index - 1]].find(
      (other) =>
        !!other &&
        other.kind === 'expense' &&
        !other.children.some((child) => node.children.some((sub) => sub.name === child.name)),
    )
  }
  const source = before.find(
    (node) => node.kind === 'expense' && node.children.length >= 2 && !!neighbour(node),
  )!
  const target = neighbour(source)!
  const child = source.children.find((sub) => !sub.isDefault) ?? source.children[0]!
  const bookings = async () =>
    (await (await page.request.get(`/api/transactions?categoryId=${child.id}&pageSize=1`)).json())
      .total as number
  const count = await bookings()

  await page.goto('/settings/categories')
  await expect(page.getByTestId('category-group').first()).toBeVisible()
  await moveByMenu(page, child.name, target.name)
  await expect(
    group(page, target.name).locator('[data-subcategory]', { hasText: child.name }),
  ).toBeVisible()
  const moved = (await categories(page))
    .find((node) => node.id === target.id)!
    .children.find((sub) => sub.id === child.id)!
  expect(moved.color).toBe(target.color)
  expect(await bookings()).toBe(count)

  // Back again: by dragging on the desktop, by the menu on the phone.
  if (test.info().project.name === 'desktop') {
    const handle = group(page, target.name)
      .locator('[data-subcategory]', { hasText: child.name })
      .locator('[data-drag-handle]')
    await handle.scrollIntoViewIfNeeded()
    const from = (await handle.boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(from.x + 20, from.y + 10, { steps: 5 })
    // The row joins every list it passes, so the lists below shift while dragging: aim again
    // until the row sits in the source list, then drop.
    const inSource = group(page, source.name).locator('[data-subcategory]', { hasText: child.name })
    for (let attempt = 0; attempt < 6 && (await inSource.count()) === 0; attempt++) {
      const first = (await group(page, source.name)
        .locator('[data-subcategory]')
        .first()
        .boundingBox())!
      await page.mouse.move(first.x + 60, first.y + first.height * 0.6, { steps: 10 })
    }
    await page.mouse.up()
  } else {
    await moveByMenu(page, child.name, source.name)
  }
  await expect(
    group(page, source.name).locator('[data-subcategory]', { hasText: child.name }),
  ).toBeVisible()
  const back = (await categories(page)).find((node) => node.id === source.id)!
  expect(back.children.some((sub) => sub.id === child.id)).toBe(true)
  expect(back.children.find((sub) => sub.id === child.id)!.color).toBe(source.color)
})
