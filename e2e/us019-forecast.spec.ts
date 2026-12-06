import { expect, test } from '@playwright/test'

/**
 * 019 US3 (quickstart Q9–Q11): Prognose steps back to past months – actual next to the
 * forecast of day 5 with the difference and the in-range note – and forward to exactly one
 * next month as a projection; a past year compares month by month.
 */
test.describe('019 US3 Prognose for past and next periods', () => {
  test('Q9: a past month shows actual against the forecast of day 5', async ({ page }) => {
    await page.goto('/analysis/forecast')
    const label = page.getByTestId('forecast-period-label')
    const current = (await label.textContent())!.trim()
    await page.getByTestId('forecast-period-prev').click()
    await expect(label).not.toHaveText(current)
    const previous = (await label.textContent())!.trim()
    await page.getByTestId('forecast-period-prev').click()
    await expect(label).not.toHaveText(previous)
    await expect(page).toHaveURL(/from=\d{4}-\d{2}-01/)
    const review = page.getByTestId('forecast-review')
    await expect(review).toBeVisible()
    await expect(page.getByTestId('forecast-review-table')).toContainText('erwartet am 5.')
    await expect(page.getByTestId('review-row-surplus')).toContainText('€')
    await expect(page.getByTestId('review-row-variable')).toBeVisible()
    await expect(page.getByTestId('forecast-review-inrange')).toBeVisible()
    await expect(page.getByTestId('forecast-review-stored')).toBeVisible()
    await expect(page.getByTestId('forecast-table')).toHaveCount(0)
  })

  test('Q10: the next month is a projection and the last step forward', async ({ page }) => {
    await page.goto('/analysis/forecast')
    await expect(page.getByTestId('forecast-next')).toHaveCount(0)
    await page.getByTestId('forecast-period-next').click()
    await expect(page.getByTestId('forecast-next')).toBeVisible()
    await expect(page.getByTestId('forecast-table')).toBeVisible()
    await expect(page.getByTestId('forecast-table')).not.toContainText('Ist bis heute')
    await expect(page.getByTestId('forecast-today')).toContainText('Erwarteter Stand')
    await expect(page.getByTestId('forecast-period-next')).toBeDisabled()
    await page.getByTestId('forecast-period-current').click()
    await expect(page.getByTestId('forecast-next')).toHaveCount(0)
    await expect(page).not.toHaveURL(/from=/)
  })

  test('Q11: a past year lists the comparison per month', async ({ page }) => {
    await page.goto('/analysis/forecast?scope=year')
    const label = page.getByTestId('forecast-period-label')
    const year = Number((await label.textContent())!.trim())
    await page.getByTestId('forecast-period-prev').click()
    await expect(label).toHaveText(String(year - 1))
    await expect(page.getByTestId('forecast-review-year')).toBeVisible()
    await expect(page.locator('[data-testid^="review-month-"]')).toHaveCount(12)
    await expect(page.getByTestId(`review-month-${year - 1}-01-01`)).toBeVisible()
  })
})
