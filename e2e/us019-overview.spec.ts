import { expect, type Page, test } from '@playwright/test'

/**
 * 019 US1 (quickstart Q1–Q6): next to the ranges, Analyse › Überblick and Gegenparteien offer
 * a period (Monat/Quartal/Jahr). Its sums equal the Geldfluss row of that month; the period
 * stays in the address across views and reloads; a range removes it; a budget month start of
 * 25 shifts the month like the budget.
 */
interface FlowMonth {
  from: string
  to: string
  label: string
  incomeCents: number
  consumptionCents: number
  isCurrent: boolean
}

const euro = (cents: number) =>
  (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

async function pickPeriod(page: Page, label: string): Promise<void> {
  await page.getByTestId('analysis-period-picker').click()
  await page
    .getByTestId('analysis-period-options')
    .getByRole('option', { name: label, exact: true })
    .click()
}

test.describe('019 US1 Analyse for a period', () => {
  test('Q1–Q2: Zeitraum selects the current month; a past month shows its sums', async ({
    page,
    request,
  }) => {
    const flow = (await (await request.get('/api/account-analysis/flow?range=1y')).json()) as {
      months: FlowMonth[]
    }
    const past = flow.months.filter((month) => !month.isCurrent).at(-1)!
    await page.goto('/analysis')
    await page.getByTestId('analysis-period-mode').click()
    await expect(page).toHaveURL(/from=\d{4}-\d{2}-\d{2}&to=|to=.*from=/)
    await expect(page.getByTestId('analysis-period-label')).toHaveText(
      flow.months.find((month) => month.isCurrent)!.label,
    )
    await expect(page.getByTestId('analysis-range-1y')).toBeVisible()
    await expect(page.getByTestId('kpi-month-end')).toBeVisible()

    // At most 3 clicks to any month (SC-001): picker, option.
    await pickPeriod(page, past.label)
    await expect(page).toHaveURL(new RegExp(`from=${past.from}`))
    await expect(page.getByTestId('kpi-income')).toContainText(euro(past.incomeCents))
    await expect(page.getByTestId('kpi-consumption')).toContainText(euro(past.consumptionCents))
    await expect(page.getByTestId('kpi-saved')).toBeVisible()
    await expect(page.getByTestId('kpi-month-end')).toHaveCount(0)
    await expect(page.getByTestId('kpi-avg-income')).toHaveCount(0)
  })

  test('Q3: quarter and year add the averages per month', async ({ page }) => {
    await page.goto('/analysis')
    await page.getByTestId('analysis-period-mode').click()
    const granularity = page.getByTestId('analysis-period-granularity')
    await granularity.getByRole('tab', { name: 'Quartal', exact: true }).click()
    await expect(page.getByTestId('analysis-period-label')).toHaveText(/^Q[1-4] \d{4}$/)
    await expect(page.getByTestId('kpi-avg-income')).toBeVisible()
    await granularity.getByRole('tab', { name: 'Jahr', exact: true }).click()
    await expect(page.getByTestId('analysis-period-label')).toHaveText(/^\d{4}$/)
    await expect(page.getByTestId('kpi-avg-consumption')).toBeVisible()
  })

  test('Q4–Q5: the period follows to Gegenparteien and survives a reload; a range removes it', async ({
    page,
  }) => {
    await page.goto('/analysis')
    await page.getByTestId('analysis-period-mode').click()
    await page.getByTestId('analysis-period-prev').click()
    const label = (await page.getByTestId('analysis-period-label').textContent())!.trim()
    const from = new URL(page.url()).searchParams.get('from')!
    const to = new URL(page.url()).searchParams.get('to')!
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      await page.getByTestId('section-nav-counterparties').click()
    } else {
      await page.getByTestId('section-nav-menu').click()
      await page.getByRole('menuitem', { name: 'Gegenparteien', exact: true }).click()
    }
    await expect(page).toHaveURL(/\/analysis\/counterparties/)
    await expect(page).toHaveURL(new RegExp(`from=${from}`))
    await page.reload()
    await expect(page.getByTestId('analysis-period-label')).toHaveText(label)
    const row = page.locator('[data-testid^="party-row-"]').first()
    await expect(row).toBeVisible()
    await row.click()
    await expect(page).toHaveURL(/\/transactions/)
    const params = new URL(page.url()).searchParams
    expect(params.get('from')).toBe(from)
    expect(params.get('to')).toBe(to)

    await page.goto(`/analysis?from=${from}&to=${to}`)
    await page.getByTestId('analysis-range-1y').click()
    await expect(page).not.toHaveURL(/from=/)
    await expect(page.getByTestId('analysis-period')).toHaveCount(0)
  })

  test('Q6: with a budget month start of 25 the month starts on the 25th', async ({
    page,
    request,
  }) => {
    const before = (await (await request.get('/api/settings')).json()) as {
      budgetMonthStart: number
    }
    await request.patch('/api/settings', { data: { budgetMonthStart: 25 } })
    try {
      await page.goto('/analysis')
      await page.getByTestId('analysis-period-mode').click()
      await expect(page.getByTestId('analysis-period-range')).toHaveText(
        /^25\.\d{2}\.(\d{4})? – 24\.\d{2}\.\d{4}$/,
      )
      expect(new URL(page.url()).searchParams.get('from')).toMatch(/-25$/)
    } finally {
      await request.patch('/api/settings', { data: { budgetMonthStart: before.budgetMonthStart } })
    }
  })
})
