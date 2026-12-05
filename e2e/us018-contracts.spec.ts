import { expect, type APIRequestContext, test } from '@playwright/test'

/**
 * 018 US3 (quickstart Q6–Q9): take over a suggestion, enter a contract with term and notice
 * (end and last day to cancel, reminder on Übersicht), insurance shown read-only, unlink a
 * payment and mark a contract as cancelled. Everything created here is deleted afterwards.
 */
const iso = (date: Date) => date.toISOString().slice(0, 10)
const monthsAgo = (n: number, day = 10) => {
  const date = new Date()
  date.setUTCDate(day)
  date.setUTCMonth(date.getUTCMonth() - n)
  return iso(date)
}

async function giroId(request: APIRequestContext): Promise<string> {
  const accounts = (await (await request.get('/api/accounts')).json()) as {
    id: string
    type: string
  }[]
  return accounts.find((acc) => acc.type === 'checking')!.id
}

async function cleanup(request: APIRequestContext, contracts: string[], bookings: string[]) {
  for (const id of contracts) await request.delete(`/api/contracts/${id}`)
  for (const id of bookings) await request.delete(`/api/transactions/${id}`)
}

test.describe('018 US3 Analyse › Verträge', () => {
  test('Q6: take over a suggestion with its payments', async ({ page, request }, info) => {
    const name = `Vorschlagtest ${info.project.name} ${Date.now() % 100000}`
    const accountId = await giroId(request)
    const bookings: string[] = []
    for (const n of [3, 2, 1]) {
      const res = await request.post('/api/transactions', {
        data: {
          accountId,
          bookingDate: monthsAgo(n),
          amountCents: -999,
          type: 'expense',
          counterparty: name,
        },
      })
      bookings.push(((await res.json()) as { id: string }).id)
    }
    const contracts: string[] = []
    try {
      await page.goto('/analysis/contracts?tab=suggestions')
      const row = page.locator('[data-testid^="suggestion-row-"]', { hasText: name })
      await expect(row).toBeVisible()
      await row.getByTestId('suggestion-accept').click()
      await expect(
        page
          .getByTestId('contract-counterparty')
          .locator('input')
          .or(page.locator('input[data-testid="contract-counterparty"]')),
      ).toHaveValue(name)
      const saved = page.waitForResponse(
        (res) => res.url().endsWith('/api/contracts') && res.request().method() === 'POST',
      )
      await page.getByTestId('contract-save').click()
      const created = (await (await saved).json()) as { id: string }
      contracts.push(created.id)
      await page.goto('/analysis/contracts')
      await page.getByTestId(`contract-row-${created.id}`).click()
      await expect(page.getByTestId('contract-payments').locator('li')).toHaveCount(3)
    } finally {
      await cleanup(request, contracts, bookings)
    }
  })

  test('Q7: contract with term and notice; reminder on Übersicht', async ({
    page,
    request,
  }, info) => {
    const contracts: string[] = []
    try {
      const fixed = await request.post('/api/contracts', {
        data: {
          name: `Laufzeittest ${info.project.name}`,
          counterparty: 'Laufzeit GmbH',
          area: 'telecom',
          amountCents: 1499,
          interval: 'monthly',
          startDate: '2025-02-01',
          minimumTermMonths: 24,
          noticeMonths: 1,
        },
      })
      const fixedRow = (await fixed.json()) as {
        id: string
        contractEnd: { endDate: string; cancellableBy: string } | null
      }
      contracts.push(fixedRow.id)
      // The rule (R5): on or before 31.12.2026 the first end is 31.01.2027.
      if (iso(new Date()) <= '2026-12-31')
        expect(fixedRow.contractEnd).toEqual({ endDate: '2027-01-31', cancellableBy: '2026-12-31' })

      const due = await request.post('/api/contracts', {
        data: {
          name: `Erinnerungstest ${info.project.name}`,
          counterparty: 'Erinnerung GmbH',
          area: 'leisure',
          amountCents: 2990,
          interval: 'monthly',
          startDate: monthsAgo(11, 1),
          minimumTermMonths: 12,
          reminderDays: 60,
        },
      })
      const dueRow = (await due.json()) as { id: string }
      contracts.push(dueRow.id)
      await page.goto('/')
      const banner = page.getByTestId('contract-reminders')
      await expect(banner).toContainText(`Erinnerungstest ${info.project.name}`)
      await page.getByTestId(`contract-reminder-dismiss-${dueRow.id}`).click()
      await expect(page.getByTestId(`contract-reminder-dismiss-${dueRow.id}`)).toHaveCount(0)
    } finally {
      await cleanup(request, contracts, [])
    }
  })

  test('Q8: insurance is listed read-only and counted', async ({ page, request }, info) => {
    const created = (await (
      await request.post('/api/insurance', {
        data: {
          type: 'liability',
          provider: `Haftpflichttest ${info.project.name}`,
          premiumCents: 5820,
          interval: 'annual',
          startDate: '2024-03-01',
        },
      })
    ).json()) as { id: string }
    try {
      const rows = (await (await request.get('/api/contracts')).json()) as {
        id: string
        source: string
        monthlyCents: number
        direction: string
      }[]
      const insurance = rows.find(
        (row) => row.source === 'insurance' && row.id === `insurance:${created.id}`,
      )!
      expect(insurance).toBeTruthy()
      const summary = (await (await request.get('/api/contracts/summary')).json()) as {
        monthlyCents: number
      }
      expect(summary.monthlyCents).toBe(
        rows
          .filter((row) => row.direction === 'out')
          .reduce((sum, row) => sum + row.monthlyCents, 0),
      )
      await page.goto('/analysis/contracts')
      const row = page.getByTestId(`contract-row-${insurance.id}`)
      await expect(row.getByTestId('contract-insurance-badge')).toBeVisible()
      await row.click()
      await expect(page).toHaveURL(/\/insurance/)
    } finally {
      await request.delete(`/api/insurance/${created.id}`)
    }
  })

  test('Q9: unlink a payment and cancel with a past end date', async ({ page, request }, info) => {
    const name = `Kündigungstest ${info.project.name} ${Date.now() % 100000}`
    const accountId = await giroId(request)
    const bookings: string[] = []
    for (const n of [2, 1]) {
      const res = await request.post('/api/transactions', {
        data: {
          accountId,
          bookingDate: monthsAgo(n),
          amountCents: -2000,
          type: 'expense',
          counterparty: name,
        },
      })
      bookings.push(((await res.json()) as { id: string }).id)
    }
    const contracts: string[] = []
    try {
      const res = await request.post('/api/contracts', {
        data: {
          name,
          counterparty: name,
          area: 'other',
          amountCents: 2000,
          interval: 'monthly',
          startDate: monthsAgo(3),
        },
      })
      const id = ((await res.json()) as { id: string }).id
      contracts.push(id)
      await page.goto(`/analysis/contracts?contract=${id}`)
      const payments = page.getByTestId('contract-payments').locator('li')
      await expect(payments).toHaveCount(2)
      await page.getByTestId(`contract-unlink-${bookings[1]}`).click()
      await expect(payments).toHaveCount(1)
      await page.getByTestId('contract-cancel-date').fill(monthsAgo(0, 1))
      await page.getByTestId('contract-cancel').click()
      await page.keyboard.press('Escape')
      await page.goto('/analysis/contracts?tab=cancelled')
      await expect(page.getByTestId(`contract-row-${id}`)).toBeVisible()
      await page.goto('/analysis/contracts')
      await expect(page.getByTestId(`contract-row-${id}`)).toHaveCount(0)
    } finally {
      await cleanup(request, contracts, bookings)
    }
  })
})
