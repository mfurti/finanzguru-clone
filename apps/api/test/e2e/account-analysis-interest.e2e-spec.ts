import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AccountDto, AnalysisInterest } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

describe('account analysis interest and fees (018 T025)', () => {
  let app: NestFastifyApplication
  let cookie: string

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
  })

  afterAll(async () => {
    await app?.close()
  })

  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, payload })

  it('names the categories and has no years without such bookings', async () => {
    const body = (await call('GET', '/api/account-analysis/interest')).json<AnalysisInterest>()
    expect(body.categories.interest?.name).toBe('Einnahmen › Zinsen')
    expect(body.categories.fees?.name).toBe('Bank und Kredit › Kontoführung')
    expect(body.categories.creditInterest?.name).toBe('Bank und Kredit › Kreditzinsen')
    expect(body.years).toEqual([])
    expect(body.feeAccounts).toEqual([])
  })

  it('sums interest, fees and credit interest per year and names accounts with fees', async () => {
    const accounts = (await call('GET', '/api/accounts')).json<AccountDto[]>()
    const giro = accounts.find((acc) => acc.type === 'checking')!
    const { categories } = (
      await call('GET', '/api/account-analysis/interest')
    ).json<AnalysisInterest>()
    const today = new Date().toISOString().slice(0, 10)
    const book = (cents: number, categoryId: string, date = today) =>
      call('POST', '/api/transactions', {
        accountId: giro.id,
        bookingDate: date,
        amountCents: cents,
        type: cents > 0 ? 'income' : 'expense',
        counterparty: 'Demo Bank',
        categoryId,
      })
    await book(870, categories.interest!.id)
    await book(-295, categories.fees!.id)
    await book(-412, categories.creditInterest!.id)
    await book(1000, categories.interest!.id, '2024-06-30')
    const body = (await call('GET', '/api/account-analysis/interest')).json<AnalysisInterest>()
    const year = Number(today.slice(0, 4))
    expect(body.years[0]).toEqual({
      year,
      interestCents: 870,
      feesCents: 295,
      creditInterestCents: 412,
      netCents: 870 - 295 - 412,
    })
    expect(body.years.at(-1)).toMatchObject({ year: 2024, interestCents: 1000, netCents: 1000 })
    expect(body.feeAccounts).toEqual([{ id: giro.id, name: giro.name, feesCents: 295 }])
  })
})
