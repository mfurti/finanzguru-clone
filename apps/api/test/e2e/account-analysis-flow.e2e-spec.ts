import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AccountDto, AnalysisFlow, TransactionPage } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

describe('account analysis flow (018 T008)', () => {
  let app: NestFastifyApplication
  let cookie: string
  let accounts: AccountDto[]

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
    accounts = (
      await app.inject({ method: 'GET', url: '/api/accounts', headers: { cookie } })
    ).json()
  })

  afterAll(async () => {
    await app?.close()
  })

  const get = <T>(url: string) =>
    app.inject({ method: 'GET', url, headers: { cookie } }).then((res) => {
      expect(res.statusCode).toBe(200)
      return res.json() as T
    })

  it('lists the months of the range oldest first', async () => {
    const body = await get<AnalysisFlow>('/api/account-analysis/flow')
    expect(body.months.length).toBeGreaterThanOrEqual(12)
    expect(body.months.at(-1)!.isCurrent).toBe(true)
    expect(body.months[0]!.from < body.months.at(-1)!.from).toBe(true)
    const three = await get<AnalysisFlow>('/api/account-analysis/flow?range=3y')
    expect(three.months.length).toBeGreaterThan(body.months.length)
    expect(three.months.some((month) => month.incomeChange !== null)).toBe(true)
  })

  it('matches the bookings of a month to the cent, depot saving as saved (SC-002)', async () => {
    const giro = accounts.find((acc) => acc.type === 'checking')!
    const depots = accounts.filter((acc) => acc.type === 'depot' || acc.type === 'reference')
    const depotNames = new Set(depots.map((acc) => acc.name.toLowerCase()))
    const body = await get<AnalysisFlow>(`/api/account-analysis/flow?accounts=${giro.id}`)
    const month = body.months.at(-2)!
    const page = await get<TransactionPage>(
      `/api/transactions?accounts=${giro.id}&from=${month.from}&to=${month.to}&pageSize=200`,
    )
    let income = 0
    let out = 0
    let toDepot = 0
    for (const tx of page.items) {
      if (tx.type === 'transfer') {
        if (tx.counterparty && depotNames.has(tx.counterparty.toLowerCase()))
          toDepot -= tx.amountCents
        continue
      }
      if (tx.amountCents >= 0) income += tx.amountCents
      else out -= tx.amountCents
    }
    expect(toDepot).toBeGreaterThan(0)
    expect(month.incomeCents).toBe(income)
    expect(month.consumptionCents + month.savedCents - toDepot).toBe(out)
    expect(month.savedCents).toBeGreaterThanOrEqual(toDepot)
    expect(month.saldoCents).toBe(income - out - toDepot)
  })

  it('widens the months to a selected period before the range (019 T009)', async () => {
    const get = async (query: string) =>
      (
        await app.inject({
          method: 'GET',
          url: `/api/account-analysis/flow?${query}`,
          headers: { cookie },
        })
      ).json<AnalysisFlow>()
    const range = await get('range=6m')
    const old = range.months[0]!
    const earlier = new Date(`${old.from}T00:00:00Z`)
    earlier.setUTCMonth(earlier.getUTCMonth() - 4)
    const from = earlier.toISOString().slice(0, 10)
    const to = new Date(Date.UTC(earlier.getUTCFullYear(), earlier.getUTCMonth() + 1, 0))
      .toISOString()
      .slice(0, 10)
    const widened = await get(`range=6m&from=${from}&to=${to}`)
    expect(widened.months[0]!.from).toBe(from)
    expect(widened.months.length).toBe(range.months.length + 4)
    const inside = await get(`range=6m&from=${range.months[2]!.from}&to=${range.months[2]!.to}`)
    expect(inside.months).toEqual(range.months)
  })
})
