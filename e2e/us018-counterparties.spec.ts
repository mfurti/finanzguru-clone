import { expect, test } from '@playwright/test'

/** 018 US6 (quickstart Q14): payees and payers by sum; a row opens its bookings. */
test('Q14: counterparties and drill-down', async ({ page, request }) => {
  const data = (await (
    await request.get('/api/account-analysis/counterparties?range=3y')
  ).json()) as { payees: { key: string; name: string; sumCents: number }[] }
  const sums = data.payees.map((row) => row.sumCents)
  expect([...sums].sort((a, b) => b - a)).toEqual(sums)
  await page.goto('/analysis/counterparties?range=3y')
  await expect(page.getByTestId('payees')).toBeVisible()
  await expect(page.getByTestId('payers')).toBeVisible()
  const first = data.payees[0]!
  await page.getByTestId(`party-row-${first.key}`).click()
  await expect(page).toHaveURL(/\/transactions\?.*q=/)
  await expect(page.getByTestId('bookings-table').or(page.locator('main'))).toContainText(
    first.name,
  )
})
