import { expect, type Page, test } from '@playwright/test'

/**
 * 017 US1 (quickstart Q1–Q4, Q8): period switcher above the transactions list. Picking a
 * month writes `from`/`to` into the address; arrows, "Aktueller Monat", reload and a copied
 * address keep the period; with a budget month start of 25 the month equals the budget's.
 */
const pad = (n: number) => String(n).padStart(2, '0')
const iso = (date: Date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
const monthLabel = (date: Date) =>
  `${new Intl.DateTimeFormat('de-DE', { month: 'long', timeZone: 'UTC' }).format(date)} ${date.getUTCFullYear()}`

async function pickPeriod(page: Page, label: string): Promise<void> {
  await page.getByTestId('booking-period-picker').click()
  await page
    .getByTestId('booking-period-options')
    .getByRole('option', { name: label, exact: true })
    .click()
}

test.describe('017 US1 period switcher in Übersicht › Transaktionen', () => {
  test('Q1–Q3, Q8: pick, step, current month, reload and copied address', async ({
    page,
    request,
  }, info) => {
    const name = `Zeitraumtest ${info.project.name} ${Date.now() % 100000}`
    const now = new Date()
    const today = iso(now)
    const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15))
    const accounts = (await (await request.get('/api/accounts')).json()) as {
      id: string
      type: string
    }[]
    const accountId = accounts.find((acc) => acc.type === 'checking')!.id
    const ids: string[] = []
    for (const bookingDate of [iso(previous), today]) {
      const res = await request.post('/api/transactions', {
        data: { accountId, bookingDate, amountCents: -1234, type: 'expense', counterparty: name },
      })
      expect(res.ok()).toBe(true)
      ids.push(((await res.json()) as { id: string }).id)
    }
    // Remove the bookings again, so the demo totals of later tests stay exact.

    await page.goto(`/transactions?q=${encodeURIComponent(name)}`)
    const rows = page.getByTestId('transactions-table').locator('tbody tr')
    const label = page.getByTestId('booking-period-label')
    await expect(label).toHaveText('Alle Buchungen')
    await expect(rows).toHaveCount(2)

    // Q2: pick last month from the dropdown.
    await pickPeriod(page, monthLabel(previous))
    await expect(label).toHaveText(monthLabel(previous))
    await expect(rows).toHaveCount(1)
    await expect(page).toHaveURL(/from=/)
    const url = new URL(page.url())
    expect(url.searchParams.get('from')).toBe(iso(previous).slice(0, 8) + '01')

    // Q3: › to the current month, where › and "Aktueller Monat" are disabled.
    await page.getByTestId('booking-period-next').click()
    await expect(label).toHaveText(monthLabel(now))
    await expect(rows).toHaveCount(1)
    await expect(page.getByTestId('booking-period-next')).toBeDisabled()
    await expect(page.getByTestId('booking-period-current')).toBeDisabled()
    await page.getByTestId('booking-period-prev').click()
    await page.getByTestId('booking-period-prev').click()
    await expect(rows).toHaveCount(0)
    await page.getByTestId('booking-period-current').click()
    await expect(label).toHaveText(monthLabel(now))

    // Q8: reload and a copied address show the same period.
    await page.reload()
    await expect(label).toHaveText(monthLabel(now))
    await expect(rows).toHaveCount(1)
    const copy = await page.context().newPage()
    await copy.goto(page.url())
    await expect(copy.getByTestId('booking-period-label')).toHaveText(monthLabel(now))
    await copy.close()

    // "Alle" restores the full list.
    await page.getByTestId('booking-period-all').click()
    await expect(label).toHaveText('Alle Buchungen')
    await expect(rows).toHaveCount(2)

    if (info.project.name === 'mobile') {
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width).toBeLessThanOrEqual(360)
    }
    // Remove the bookings again, so the demo totals of later tests stay exact.
    for (const id of ids) await request.delete(`/api/transactions/${id}`)
  })

  test('Q4: with a budget month start of 25 the month equals the budget month', async ({
    page,
    request,
  }) => {
    const before = (await (await request.get('/api/settings')).json()) as {
      budgetMonthStart: number
    }
    await request.patch('/api/settings', { data: { budgetMonthStart: 25 } })
    try {
      await page.goto('/budget')
      const budgetRange = (await page.getByTestId('period-range').textContent())!.trim()
      expect(budgetRange).toMatch(/^25\.\d{2}\. – 24\.\d{2}\.$/)

      await page.goto('/transactions')
      await page.getByTestId('booking-period-current').click()
      await expect(page.getByTestId('booking-period-label')).not.toHaveText('Alle Buchungen')
      const range = (await page.getByTestId('booking-period-range').textContent())!.trim()
      // "25.11. – 24.12.2026" on transactions, "25.11. – 24.12." in the budget.
      expect(range.slice(0, budgetRange.length)).toBe(budgetRange)
      expect(new URL(page.url()).searchParams.get('from')).toMatch(/-25$/)
    } finally {
      await request.patch('/api/settings', { data: { budgetMonthStart: before.budgetMonthStart } })
    }
  })

  test('Q5: quarter and year step by quarter and year', async ({ page }) => {
    await page.goto('/transactions')
    const label = page.getByTestId('booking-period-label')
    const granularity = page.getByTestId('booking-period-granularity')
    await granularity.getByRole('tab', { name: 'Quartal', exact: true }).click()
    await expect(label).toHaveText(/^Q[1-4] \d{4}$/)
    await expect(page.getByTestId('booking-period-current')).toHaveText('Aktuelles Quartal')
    const quarter = (await label.textContent())!.trim()
    await page.getByTestId('booking-period-prev').click()
    await expect(label).not.toHaveText(quarter)
    await expect(page).toHaveURL(/from=\d{4}-(01|04|07|10)-01/)

    await granularity.getByRole('tab', { name: 'Jahr', exact: true }).click()
    await expect(label).toHaveText(/^\d{4}$/)
    const year = Number((await label.textContent())!.trim())
    await page.getByTestId('booking-period-prev').click()
    await expect(label).toHaveText(String(year - 1))
    await page.getByTestId('booking-period-all').click()
    await expect(label).toHaveText('Alle Buchungen')
  })

  test('Q6, Q7, Q9, Q10: filter panel, custom range, Ungeprüft, export and reset', async ({
    page,
    request,
  }, info) => {
    const name = `Zeitraumfilter ${info.project.name} ${Date.now() % 100000}`
    const now = new Date()
    const month = (day: number) =>
      iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, day)))
    const accounts = (await (await request.get('/api/accounts')).json()) as {
      id: string
      type: string
    }[]
    const accountId = accounts.find((acc) => acc.type === 'checking')!.id
    const ids: string[] = []
    for (const bookingDate of [month(5), month(20), iso(now)]) {
      const res = await request.post('/api/transactions', {
        data: { accountId, bookingDate, amountCents: -999, type: 'expense', counterparty: name },
      })
      expect(res.ok()).toBe(true)
      ids.push(((await res.json()) as { id: string }).id)
    }
    try {
      await page.goto(`/transactions?q=${encodeURIComponent(name)}`)
      const rows = page.getByTestId('transactions-table').locator('tbody tr')
      const label = page.getByTestId('booking-period-label')
      const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
      await pickPeriod(page, monthLabel(previous))
      await expect(rows).toHaveCount(2)

      // Q9: Ungeprüft tile counts the period, the export carries it.
      await expect(page.getByTestId('unreviewed-count')).toHaveText('2')
      const href = (await page.getByTestId('transactions-export').getAttribute('href'))!
      expect(href).toContain(`from=${month(1)}`)
      expect(href).toContain(`q=`)

      // Q6: the filter panel shows the period's dates.
      await page.getByTestId('filter-button').click()
      await expect(page.getByTestId('filter-from')).toHaveValue(month(1))

      // Q7: a custom range shows as "Eigener Zeitraum"; ‹ goes to the month before.
      await page.getByTestId('filter-from').fill(month(3))
      await page.getByTestId('filter-to').fill(month(17))
      await page.getByTestId('filter-apply').click()
      await expect(label).toHaveText('Eigener Zeitraum')
      await expect(rows).toHaveCount(1)
      await page.getByTestId('booking-period-prev').click()
      const before = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1))
      await expect(label).toHaveText(monthLabel(before))

      // Q10: resetting the filters returns to "Alle Buchungen".
      await page.getByTestId('filter-button').click()
      await page.getByTestId('filter-reset').click()
      await expect(label).toHaveText('Alle Buchungen')
    } finally {
      for (const id of ids) await request.delete(`/api/transactions/${id}`)
    }
  })
})
