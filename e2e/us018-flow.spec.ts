import { expect, test } from '@playwright/test'

/**
 * 018 US2 (quickstart Q4, Q5): Geldfluss shows 12 months; a complete month matches the
 * bookings in Übersicht › Transaktionen to the cent (transfers neutral, the savings plan to
 * the depot as "gespart"); a month's card opens its bookings (019).
 */
type Month = {
  from: string
  to: string
  label: string
  incomeCents: number
  consumptionCents: number
  savedCents: number
  saldoCents: number
}

test.describe('018 US2 Analyse › Geldfluss', () => {
  test('Q4: 12 months that match the bookings', async ({ page, request }) => {
    const accounts = (await (await request.get('/api/accounts')).json()) as {
      id: string
      type: string
      name: string
    }[]
    const giro = accounts.find((acc) => acc.type === 'checking')!
    const depots = new Set(
      accounts
        .filter((acc) => acc.type === 'depot' || acc.type === 'reference')
        .map((acc) => acc.name.toLowerCase()),
    )
    const flow = (await (
      await request.get(`/api/account-analysis/flow?accounts=${giro.id}`)
    ).json()) as { months: Month[] }
    expect(flow.months.length).toBeGreaterThanOrEqual(12)
    const month = flow.months.at(-2)!
    const list = (await (
      await request.get(
        `/api/transactions?accounts=${giro.id}&from=${month.from}&to=${month.to}&pageSize=200`,
      )
    ).json()) as { items: { amountCents: number; type: string; counterparty: string | null }[] }
    // Saldo = every booking except transfers between own bank accounts (0 cent difference).
    const expected = list.items
      .filter((tx) => tx.type !== 'transfer' || depots.has((tx.counterparty ?? '').toLowerCase()))
      .reduce((sum, tx) => sum + tx.amountCents, 0)
    expect(month.saldoCents).toBe(expected)
    expect(month.incomeCents - month.consumptionCents - month.savedCents).toBe(month.saldoCents)
    expect(month.savedCents).toBeGreaterThan(0)

    await page.goto(`/analysis/flow?accounts=${giro.id}`)
    await expect(page.getByTestId('flow-chart')).toBeVisible()
    const row = page.getByTestId(`flow-row-${month.from}`)
    await expect(row).toContainText(month.label)
    await expect(row).toContainText('€')
  })

  test('Q5: a month opens its bookings with the filter', async ({ page, request }) => {
    const flow = (await (await request.get('/api/account-analysis/flow')).json()) as {
      months: Month[]
    }
    const month = flow.months.at(-2)!
    await page.goto('/analysis/flow')
    // 019: a row selects the month; its card opens the bookings.
    await page.getByTestId(`flow-row-${month.from}`).click()
    await page.getByTestId('flow-month-bookings').click()
    await expect(page).toHaveURL(new RegExp(`/transactions[?].*from=${month.from}`))
    await expect(page).toHaveURL(new RegExp(`to=${month.to}`))
    await expect(page.getByTestId('booking-period-label')).toHaveText(month.label)
  })
})
