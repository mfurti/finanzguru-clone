import { expect, type Page, test } from '@playwright/test'

/**
 * 019 US2 (quickstart Q7, Q8): in Geldfluss a bar, a row or the period bar selects a month.
 * It is highlighted, a card shows its figures and the prior-year change and opens its
 * bookings; a month older than the range widens the chart; the month stays selected when
 * switching to Überblick and back.
 */
interface FlowMonth {
  from: string
  to: string
  label: string
  incomeCents: number
  isCurrent: boolean
}

const euro = (cents: number) =>
  (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

async function openView(page: Page, key: string, label: string): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    await page.getByTestId(`section-nav-${key}`).click()
  } else {
    await page.getByTestId('section-nav-menu').click()
    await page.getByRole('menuitem', { name: label, exact: true }).click()
  }
}

test.describe('019 US2 Geldfluss: pick a month', () => {
  test('Q7: bar and row select a month; the card opens its bookings', async ({ page, request }) => {
    const flow = (await (await request.get('/api/account-analysis/flow?range=1y')).json()) as {
      months: FlowMonth[]
    }
    const complete = flow.months.filter((month) => !month.isCurrent)
    const rowMonth = complete.at(-1)!
    await page.goto('/analysis/flow')
    const rows = page.locator('[data-testid^="flow-row-"]')
    const count = await rows.count()

    // A bar of the chart selects its month.
    const bar = page.getByTestId('flow-chart').locator('svg path[class$="-bar"]').first()
    await bar.dispatchEvent('click')
    await expect(page).toHaveURL(/from=/)
    await expect(page.getByTestId('flow-month-card')).toBeVisible()

    await page.getByTestId(`flow-row-${rowMonth.from}`).click()
    await expect(page).toHaveURL(new RegExp(`from=${rowMonth.from}`))
    await expect(page.getByTestId(`flow-row-${rowMonth.from}`)).toHaveAttribute(
      'data-selected',
      'true',
    )
    await expect(page.getByTestId('analysis-period-label')).toHaveText(rowMonth.label)
    const card = page.getByTestId('flow-month-card')
    await expect(card).toContainText(rowMonth.label)
    await expect(page.getByTestId('flow-month-income')).toContainText(euro(rowMonth.incomeCents))
    await expect(page.getByTestId('flow-month-yoy')).toContainText('%')
    // The chart keeps its range.
    await expect(rows).toHaveCount(count)

    // US2 scenario 4: Überblick and back keep the month.
    await openView(page, 'overview', 'Überblick')
    await expect(page.getByTestId('analysis-period-label')).toHaveText(rowMonth.label)
    await openView(page, 'flow', 'Geldfluss')
    await expect(page.getByTestId(`flow-row-${rowMonth.from}`)).toHaveAttribute(
      'data-selected',
      'true',
    )

    await page.getByTestId('flow-month-bookings').click()
    await expect(page).toHaveURL(new RegExp(`/transactions[?].*from=${rowMonth.from}`))
    await expect(page.getByTestId('booking-period-label')).toHaveText(rowMonth.label)
  })

  test('Q8: a month older than the range widens the chart', async ({ page, request }) => {
    const flow = (await (await request.get('/api/account-analysis/flow?range=6m')).json()) as {
      months: FlowMonth[]
    }
    await page.goto('/analysis/flow?range=6m')
    const rows = page.locator('[data-testid^="flow-row-"]')
    await expect(rows).toHaveCount(flow.months.length)
    await page.getByTestId('analysis-period-mode').click()
    const steps = flow.months.length + 2
    for (let i = 0; i < steps; i++) {
      const before = new URL(page.url()).searchParams.get('from')
      await page.getByTestId('analysis-period-prev').click()
      await expect(page).not.toHaveURL(new RegExp(`from=${before}`))
    }
    const from = new URL(page.url()).searchParams.get('from')!
    await expect(page.getByTestId(`flow-row-${from}`)).toHaveAttribute('data-selected', 'true')
    expect(await rows.count()).toBeGreaterThan(flow.months.length)
    expect(new URL(page.url()).searchParams.get('range')).toBe('6m')
  })
})
