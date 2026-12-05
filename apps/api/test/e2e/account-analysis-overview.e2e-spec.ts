import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AccountDto, AnalysisOverview } from '@finance/shared'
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
})
