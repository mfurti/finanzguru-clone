import { expect, test } from '@playwright/test'

/**
 * 018 US5 (quickstart Q13): Budget shows "Kategorien & Budgets" and "Sankey"; one category
 * list with budget bars and "＋" for categories without budget; the old Budgets address opens
 * the new view. Created budgets are deleted afterwards.
 */
test('Q13: categories and budgets in one view', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'desktop', 'changes shared budgets, runs once')
  const existing = (await (await request.get('/api/budgets')).json()) as { id: string }[]
  for (const budget of existing) await request.delete(`/api/budgets/${budget.id}`)
  // An expense today, so the current budget month lists at least one category.
  const accounts = (await (await request.get('/api/accounts')).json()) as {
    id: string
    type: string
  }[]
  const tree = (await (await request.get('/api/categories')).json()) as {
    id: string
    kind: string
    name: string
  }[]
  const target = tree.find((node) => node.kind === 'expense' && node.name === 'Lebenshaltung')!
  const booking = (await (
    await request.post('/api/transactions', {
      data: {
        accountId: accounts.find((acc) => acc.type === 'checking')!.id,
        bookingDate: new Date().toISOString().slice(0, 10),
        amountCents: -4200,
        type: 'expense',
        counterparty: 'Budgettest',
        categoryId: target.id,
      },
    })
  ).json()) as { id: string }
  await page.goto('/budget')
  await expect(page.getByTestId('section-nav')).toContainText('Kategorien & Budgets')
  await expect(page.getByTestId('section-nav')).toContainText('Sankey')
  await expect(page.getByTestId('section-nav-budgets')).toHaveCount(0)

  const categoryId = target.id
  const setButton = page.getByTestId(`budget-set-${categoryId}`)
  await expect(setButton).toBeVisible()
  await setButton.click()
  await page.getByTestId('budget-limit').fill('100')
  await page.getByTestId('budget-limit').press('Tab')
  const saved = page.waitForResponse(
    (res) => res.url().endsWith('/api/budgets') && res.request().method() === 'POST',
  )
  await page.getByTestId('budget-save').click()
  const budget = (await (await saved).json()) as { id: string }
  try {
    await expect(page.getByTestId(`budget-progress-${categoryId}`)).toBeVisible()
    await expect(page.getByTestId(`budget-set-${categoryId}`)).toHaveCount(0)
    await expect(page.getByTestId('budget-chart')).toBeVisible()
    await expect(page.getByTestId('budget-list')).toContainText('100,00')

    await page.goto('/budget/budgets')
    await expect(page).toHaveURL(/\/budget$/)
    await expect(page.getByTestId(`budget-progress-${categoryId}`)).toBeVisible()
  } finally {
    await request.delete(`/api/budgets/${budget.id}`)
    await request.delete(`/api/transactions/${booking.id}`)
  }
})
