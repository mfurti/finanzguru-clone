import { expect, test } from '@playwright/test'

/**
 * 018 US1 (quickstart Q1–Q3): the Analyse tab sits between Übersicht and Investments, shows
 * the key figures, the balance chart and the split by account, offers only bank accounts in
 * the filter and keeps filter and range in the address.
 */
test.describe('018 US1 Analyse › Überblick', () => {
  test('Q1: tab order in the main navigation', async ({ page }) => {
    await page.goto('/')
    const tabs = page.getByTestId('main-tabs').getByRole('link')
    await expect(tabs.nth(0)).toHaveText(/Übersicht/)
    await expect(tabs.nth(1)).toHaveText(/Analyse/)
    await expect(tabs.nth(2)).toHaveText(/Investments/)
    await tabs.nth(1).click()
    await expect(page).toHaveURL(/\/analysis/)
  })

  test('Q2: key figures, chart and split; no depot in the filter', async ({ page }) => {
    await page.goto('/analysis')
    for (const id of [
      'kpi-total',
      'kpi-change',
      'kpi-income',
      'kpi-consumption',
      'kpi-savings-rate',
      'kpi-reserve',
      'kpi-month-end',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible()
    }
    await expect(page.getByTestId('kpi-total')).toContainText('€')
    await expect(page.getByTestId('balance-chart').locator('svg').first()).toBeVisible()
    await expect(page.getByTestId('account-split')).toBeVisible()
    await page.getByTestId('account-filter').click()
    await expect(page.getByRole('checkbox', { name: /Depot/ })).toHaveCount(0)
  })

  test('Q3: account filter and range change the figures and survive a reload', async ({
    page,
    request,
  }) => {
    const accounts = (await (await request.get('/api/accounts')).json()) as {
      id: string
      type: string
    }[]
    const savings =
      accounts.find((acc) => acc.type === 'savings') ??
      accounts.find((acc) => acc.type === 'checking')!
    await page.goto('/analysis')
    await page.getByTestId(`account-split-${savings.id}`).click()
    await expect(page).toHaveURL(new RegExp(`accounts=${savings.id}`))
    // Only the chosen account is left in the figures.
    await expect(page.locator('[data-testid^="account-split-"]')).toHaveCount(1)
    await expect(page.getByTestId(`account-split-${savings.id}`)).toBeVisible()
    await page.getByTestId('analysis-range-6m').click()
    await expect(page).toHaveURL(/range=6m/)
    await page.reload()
    await expect(page).toHaveURL(
      new RegExp(`accounts=${savings.id}.*range=6m|range=6m.*accounts=${savings.id}`),
    )
    await expect(page.getByTestId('analysis-range-6m')).toHaveAttribute('aria-selected', 'true')
  })
})
