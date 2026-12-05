import { expect, type Page, test } from '@playwright/test'

/** 018 US9 (quickstart Q17): checkbox rows get a light background on hover, light and dark. */
async function hoverChanges(page: Page): Promise<void> {
  await page.goto('/transactions')
  await page.getByTestId('account-filter').click()
  const accounts = (await (await page.request.get('/api/accounts')).json()) as {
    name: string
    isHidden: boolean
    archivedAt: string | null
  }[]
  const name = accounts.find((acc) => !acc.isHidden && !acc.archivedAt)!.name
  const row = page
    .getByRole('checkbox', { name })
    .first()
    .locator('xpath=ancestor::*[@data-slot="root"][1]')
  await expect(row).toBeVisible()
  await page.mouse.move(0, 0)
  const before = await row.evaluate((el) => getComputedStyle(el).backgroundColor)
  await row.hover()
  await expect
    .poll(() => row.evaluate((el) => getComputedStyle(el).backgroundColor))
    .not.toBe(before)
}

test.describe('018 US9 checkbox hover', () => {
  test.skip(() => test.info().project.name !== 'desktop', 'hover needs a pointer')

  test('Q17: light mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await hoverChanges(page)
  })

  test('Q17: dark mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await hoverChanges(page)
  })
})
