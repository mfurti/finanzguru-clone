import { expect, test } from '@playwright/test'

/**
 * 018 US8 (quickstart Q16): Investments › Buchungen in one card – filter in the card header,
 * the page switcher visible without scrolling the page, the header row sticky.
 */
test('Q16: bookings card fits the screen', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'desktop layout')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/investments/transactions')
  const card = page.getByTestId('investment-transactions')
  await expect(card.getByTestId('tx-filter-button')).toBeVisible()
  const pager = card.getByRole('navigation').first()
  await expect(pager).toBeInViewport()
  const box = await card.boundingBox()
  expect(box!.y + box!.height).toBeLessThanOrEqual(800)
  const header = card.locator('thead').first()
  const before = await header.boundingBox()
  await card.locator('tbody').hover()
  await page.mouse.wheel(0, 600)
  await expect(header).toBeInViewport()
  const after = await header.boundingBox()
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(2)
})

test('Q16: phone keeps the cards reachable without sideways overflow', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'phone layout')
  await page.goto('/investments/transactions')
  await expect(page.getByTestId('tx-filter-button')).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
