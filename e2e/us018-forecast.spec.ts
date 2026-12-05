import { expect, test } from '@playwright/test'

/**
 * 018 US4 (quickstart Q10–Q12): Prognose shows the income-surplus statement, the expected
 * balance with its range and lowest point; an expected income appears in the table; a lower
 * limit above the lowest point warns; the year view shows the expected yearly result.
 * Created data and the changed setting are restored afterwards.
 */
type Forecast = {
  to: string
  expectedBalanceCents: number
  lowest: { balanceCents: number }
}

test.describe('018 US4 Analyse › Prognose', () => {
  test('Q10: statement, expected balance, range and lowest point', async ({ page }) => {
    await page.goto('/analysis/forecast')
    await expect(page.getByTestId('forecast-table')).toBeVisible()
    await expect(page.getByTestId('forecast-table')).toContainText('Ist bis heute')
    await expect(page.getByTestId('forecast-table')).toContainText('noch erwartet')
    await expect(page.getByTestId('forecast-balance')).toContainText('€')
    await expect(page.getByTestId('forecast-lowest')).toContainText('Tiefster Stand')
    await expect(page.getByTestId('forecast-chart').locator('svg').first()).toBeVisible()
    await expect(page.getByText('Schätzung')).toBeVisible()
  })

  test('Q11: expected income and lower-limit warning', async ({ page, request }, info) => {
    const label = `Weihnachtsgeld ${info.project.name}`
    const before = (await (await request.get('/api/account-analysis/forecast')).json()) as Forecast
    const created = (await (
      await request.post('/api/expected-amounts', {
        data: { label, amountCents: 8000, direction: 'in', date: before.to },
      })
    ).json()) as { id: string }
    try {
      await request.patch('/api/settings', {
        data: { forecastLowerLimitCents: before.lowest.balanceCents + 100000 },
      })
      await page.goto('/analysis/forecast')
      await expect(page.getByTestId(`forecast-row-expected:${created.id}`)).toContainText(label)
      await expect(page.getByTestId(`expected-row-${created.id}`)).toBeVisible()
      await expect(page.getByTestId('forecast-limit-warning')).toBeVisible()
    } finally {
      await request.delete(`/api/expected-amounts/${created.id}`)
      await request.patch('/api/settings', { data: { forecastLowerLimitCents: null } })
    }
  })

  test('Q12: year view', async ({ page }) => {
    await page.goto('/analysis/forecast')
    await page.getByTestId('forecast-scope').getByRole('tab', { name: 'Dieses Jahr' }).click()
    await expect(page).toHaveURL(/scope=year/)
    await expect(page.getByTestId('forecast-balance')).toContainText('31.12.')
    await expect(page.getByTestId('forecast-table')).toContainText('Einnahmen-Überschuss-Rechnung')
  })
})
