import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AccountDto, AnalysisFlow, AnalysisOverview } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

describe('account analysis overview (018 T004)', () => {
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

  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } })

  it('needs the owner session', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/api/account-analysis/overview' })).statusCode,
    ).toBe(401)
  })

  it('covers only bank accounts with history and key figures', async () => {
    const response = await get('/api/account-analysis/overview')
    expect(response.statusCode).toBe(200)
    const body = response.json<AnalysisOverview>()
    expect(body.accounts.length).toBeGreaterThan(0)
    expect(
      body.accounts.every((acc) =>
        ['checking', 'savings', 'credit_card', 'cash'].includes(acc.type),
      ),
    ).toBe(true)
    expect(body.totalCents).toBe(body.accounts.reduce((sum, acc) => sum + acc.balanceCents, 0))
    expect(body.history.length).toBeGreaterThan(300)
    const last = body.history.at(-1)!
    expect(last.totalCents).toBe(body.totalCents)
    expect(Object.keys(last.byAccount).sort()).toEqual(body.accounts.map((acc) => acc.id).sort())
    expect(body.changeCents).toBe(body.totalCents - body.history[0]!.totalCents)
    expect(body.avgIncomeCents).toBeGreaterThan(0)
    expect(body.expectedMonthEndCents).not.toBeNull()
  })

  it('filters by account and range', async () => {
    const bank = accounts.find((acc) => acc.type === 'checking')!
    const body = (
      await get(`/api/account-analysis/overview?accounts=${bank.id}&range=6m`)
    ).json<AnalysisOverview>()
    expect(body.accounts.map((acc) => acc.id)).toEqual([bank.id])
    expect(body.history.length).toBeLessThan(200)
  })

  it('ignores depots and rejects an unknown range', async () => {
    const depot = accounts.find((acc) => acc.type === 'depot')!
    const body = (
      await get(`/api/account-analysis/overview?accounts=${depot.id}`)
    ).json<AnalysisOverview>()
    expect(body.accounts).toEqual([])
    expect(body.totalCents).toBe(0)
    expect((await get('/api/account-analysis/overview?range=2y')).statusCode).toBe(400)
  })

  describe('period mode (019 T003)', () => {
    it('equals the Geldfluss row for each of the last 12 months (SC-002)', async () => {
      const flow = (await get('/api/account-analysis/flow?range=1y')).json<AnalysisFlow>()
      const months = flow.months.filter((month) => !month.isCurrent).slice(-12)
      expect(months.length).toBeGreaterThanOrEqual(11)
      for (const month of months) {
        const body = (
          await get(`/api/account-analysis/overview?from=${month.from}&to=${month.to}`)
        ).json<AnalysisOverview>()
        expect(body.period).toMatchObject({
          from: month.from,
          to: month.to,
          incomeCents: month.incomeCents,
          consumptionCents: month.consumptionCents,
          savedCents: month.savedCents,
          saldoCents: month.saldoCents,
          months: 1,
          avgIncomeCents: month.incomeCents,
        })
      }
    })

    it('covers only the period: history, change and no month end for the past', async () => {
      const flow = (await get('/api/account-analysis/flow?range=1y')).json<AnalysisFlow>()
      const month = flow.months.filter((item) => !item.isCurrent).at(-2)!
      const body = (
        await get(`/api/account-analysis/overview?from=${month.from}&to=${month.to}`)
      ).json<AnalysisOverview>()
      expect(body.history[0]!.date >= month.from).toBe(true)
      expect(body.history.at(-1)!.date).toBe(month.to)
      expect(body.totalCents).toBe(body.history.at(-1)!.totalCents)
      expect(body.expectedMonthEndCents).toBeNull()
      // The change equals the saldo of the month: bookings are the only movement.
      expect(body.changeCents).toBe(month.saldoCents)
      expect(body.reserveMonths).not.toBeNull()
    })

    it('averages a year per month and keeps the month end for the current period', async () => {
      const flow = (await get('/api/account-analysis/flow?range=1y')).json<AnalysisFlow>()
      const current = flow.months.find((item) => item.isCurrent)!
      const body = (
        await get(`/api/account-analysis/overview?from=${current.from}&to=${current.to}`)
      ).json<AnalysisOverview>()
      expect(body.expectedMonthEndCents).not.toBeNull()
      const year = (
        await get('/api/account-analysis/overview?from=2025-01-01&to=2025-12-31')
      ).json<AnalysisOverview>()
      expect(year.period!.months).toBe(12)
      expect(Math.abs(year.period!.avgIncomeCents * 12 - year.period!.incomeCents)).toBeLessThan(12)
    })

    it('is empty before the first booking and rejects incomplete periods', async () => {
      const body = (
        await get('/api/account-analysis/overview?from=2000-01-01&to=2000-01-31')
      ).json<AnalysisOverview>()
      expect(body.history).toEqual([])
      expect(body.period!.incomeCents).toBe(0)
      expect((await get('/api/account-analysis/overview?from=2026-11-01')).statusCode).toBe(400)
      expect(
        (await get('/api/account-analysis/overview?from=2026-11-30&to=2026-11-01')).statusCode,
      ).toBe(400)
    })
  })
})
