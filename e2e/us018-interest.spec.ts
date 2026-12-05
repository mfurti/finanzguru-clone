import { expect, test } from '@playwright/test'

/** 018 US7 (quickstart Q15): interest and fees per year, account with fees named. */
test('Q15: interest and fees per year', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'desktop', 'creates bookings, runs once')
  const accounts = (await (await request.get('/api/accounts')).json()) as {
    id: string
    type: string
    name: string
  }[]
  const giro = accounts.find((acc) => acc.type === 'checking')!
  const { categories } = (await (await request.get('/api/account-analysis/interest')).json()) as {
    categories: Record<'interest' | 'fees', { id: string }>
  }
  const today = new Date().toISOString().slice(0, 10)
  const ids: string[] = []
  for (const [cents, category] of [
    [870, categories.interest.id],
    [-295, categories.fees.id],
  ] as const) {
    const res = await request.post('/api/transactions', {
      data: {
        accountId: giro.id,
        bookingDate: today,
        amountCents: cents,
        type: cents > 0 ? 'income' : 'expense',
        counterparty: 'Zinstest Bank',
        categoryId: category,
      },
    })
    ids.push(((await res.json()) as { id: string }).id)
  }
  try {
    await page.goto('/analysis/interest')
    await expect(page.getByTestId('interest-table')).toContainText(today.slice(0, 4))
    await expect(page.getByTestId('interest-table')).toContainText('8,70')
    await expect(page.getByTestId('fee-accounts')).toContainText(giro.name)
  } finally {
    for (const id of ids) await request.delete(`/api/transactions/${id}`)
  }
})
