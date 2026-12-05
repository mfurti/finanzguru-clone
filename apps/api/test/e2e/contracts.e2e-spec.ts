import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type {
  AccountDto,
  ContractDetail,
  ContractReminder,
  ContractRow,
  ContractSummary,
  InsuranceDto,
} from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

const phone = {
  name: 'Mobilfunk',
  counterparty: 'Demo Mobilfunk GmbH',
  area: 'telecom',
  amountCents: 1499,
  interval: 'monthly',
  startDate: '2025-02-01',
  minimumTermMonths: 24,
  noticeMonths: 1,
}

describe('contracts API (018 T012)', () => {
  let app: NestFastifyApplication
  let cookie: string

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
  })

  afterAll(async () => {
    await app?.close()
  })

  const call = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, payload })

  it('needs the owner session', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/contracts' })).statusCode).toBe(401)
  })

  it('creates a contract with its computed dates', async () => {
    const response = await call('POST', '/api/contracts', phone)
    expect(response.statusCode).toBe(201)
    const row = response.json<ContractRow>()
    expect(row).toMatchObject({
      source: 'contract',
      direction: 'out',
      renewal: 'monthly',
      reminderDays: 14,
      status: 'active',
      monthlyCents: 1499,
    })
    expect(row.contractEnd).not.toBeNull()
    expect(row.nextPaymentDate).not.toBeNull()
    expect((await call('GET', `/api/contracts/${row.id}`)).json<ContractRow>().id).toBe(row.id)
  })

  it.each([
    [{ name: '' }],
    [{ name: 'x'.repeat(81) }],
    [{ area: 'insurance' }],
    [{ amountCents: 0 }],
    [{ interval: 'weekly' }],
    [{ startDate: '2025-02-30' }],
    [{ minimumTermMonths: 121 }],
    [{ noticeMonths: 25 }],
    [{ renewal: 'extend' }],
    [{ renewalMonths: 12 }],
    [{ reminderDays: 91 }],
    [{ note: 'x'.repeat(2001) }],
    [{ categoryId: 'missing' }],
  ])('rejects %o with 400', async (patch) => {
    expect((await call('POST', '/api/contracts', { ...phone, ...patch })).statusCode).toBe(400)
  })

  it('edits, cancels and deletes', async () => {
    const row = (await call('POST', '/api/contracts', phone)).json<ContractRow>()
    const edited = await call('PATCH', `/api/contracts/${row.id}`, {
      amountCents: 1699,
      renewal: 'extend',
      renewalMonths: 12,
    })
    expect(edited.statusCode).toBe(200)
    expect(edited.json<ContractRow>()).toMatchObject({ amountCents: 1699, renewalMonths: 12 })
    expect(
      (await call('PATCH', `/api/contracts/${row.id}`, { renewal: 'monthly' })).statusCode,
    ).toBe(400)
    const past = await call('POST', `/api/contracts/${row.id}/cancel`, { endDate: '2025-12-31' })
    expect(past.json<ContractRow>()).toMatchObject({ status: 'cancelled', contractEnd: null })
    const cancelled = (await call('GET', '/api/contracts?status=cancelled')).json<ContractRow[]>()
    expect(cancelled.some((item) => item.id === row.id)).toBe(true)
    expect((await call('DELETE', `/api/contracts/${row.id}`)).statusCode).toBe(204)
    expect((await call('GET', `/api/contracts/${row.id}`)).statusCode).toBe(404)
  })

  it('lists insurance read-only and counts it in the summary (SC-005)', async () => {
    const created = await call('POST', '/api/insurance', {
      type: 'liability',
      provider: 'Demo Haftpflicht AG',
      premiumCents: 5820,
      interval: 'annual',
      startDate: '2024-03-01',
    })
    expect(created.statusCode).toBe(201)
    const insurance = (await call('GET', '/api/insurance')).json<InsuranceDto[]>()
    const rows = (await call('GET', '/api/contracts')).json<ContractRow[]>()
    const fromInsurance = rows.filter((row) => row.source === 'insurance')
    expect(fromInsurance.map((row) => row.insuranceId).sort()).toEqual(
      insurance
        .filter((item) => !item.endDate)
        .map((item) => item.id)
        .sort(),
    )
    expect(fromInsurance.every((row) => row.area === 'insurance')).toBe(true)
    const id = fromInsurance[0]!.id
    expect((await call('PATCH', `/api/contracts/${id}`, { amountCents: 1 })).statusCode).toBe(404)
    expect((await call('DELETE', `/api/contracts/${id}`)).statusCode).toBe(404)
    const summary = (await call('GET', '/api/contracts/summary')).json<ContractSummary>()
    const expected = rows
      .filter((row) => row.direction === 'out')
      .reduce((sum, row) => sum + row.monthlyCents, 0)
    expect(summary.monthlyCents).toBe(expected)
    expect(summary.byArea.reduce((sum, area) => sum + area.monthlyCents, 0)).toBe(expected)
    expect(summary.incomeShare).not.toBeNull()
  })

  it('links payments, shows price changes and lets the owner correct links (T013)', async () => {
    const accounts = (await call('GET', '/api/accounts')).json<AccountDto[]>()
    const giro = accounts.find((acc) => acc.type === 'checking')!
    const ids: string[] = []
    for (const [date, cents] of [
      ['2026-08-15', -1299],
      ['2026-09-15', -1299],
      ['2026-10-15', -1499],
    ] as const) {
      const res = await call('POST', '/api/transactions', {
        accountId: giro.id,
        bookingDate: date,
        amountCents: cents,
        type: 'expense',
        counterparty: 'Linktest Funk GmbH',
      })
      ids.push(res.json<{ id: string }>().id)
    }
    const row = (
      await call('POST', '/api/contracts', {
        ...phone,
        counterparty: 'Linktest Funk GmbH',
        amountCents: 1499,
        startDate: '2026-08-01',
      })
    ).json<ContractRow>()
    let detail = (await call('GET', `/api/contracts/${row.id}`)).json<ContractDetail>()
    expect(detail.payments.map((p) => p.transactionId)).toEqual([...ids].reverse())
    expect(detail.priceChange).toEqual({ fromCents: 1299, toCents: 1499, date: '2026-10-15' })
    expect(detail.nextPaymentDate).not.toBeNull()

    expect(
      (
        await call('POST', `/api/contracts/${row.id}/links`, {
          transactionId: ids[2],
          mode: 'unlinked',
        })
      ).statusCode,
    ).toBe(204)
    detail = (await call('GET', `/api/contracts/${row.id}`)).json<ContractDetail>()
    expect(detail.payments).toHaveLength(2)
    expect(detail.priceChange).toBeNull()
    expect((await call('DELETE', `/api/contracts/${row.id}/links/${ids[2]}`)).statusCode).toBe(204)
    expect(
      (await call('GET', `/api/contracts/${row.id}`)).json<ContractDetail>().payments,
    ).toHaveLength(3)
    expect(
      (
        await call('POST', `/api/contracts/${row.id}/links`, {
          transactionId: 'missing',
          mode: 'linked',
        })
      ).statusCode,
    ).toBe(404)
    await call('DELETE', `/api/contracts/${row.id}`)
    for (const id of ids) await call('DELETE', `/api/transactions/${id}`)
  })

  it('reminds of a contract that can soon be cancelled and forgets a dismissed date', async () => {
    const today = new Date().toISOString().slice(0, 10)
    const start = new Date()
    start.setUTCMonth(start.getUTCMonth() - 11)
    const row = (
      await call('POST', '/api/contracts', {
        ...phone,
        name: 'Erinnerungstest',
        startDate: start.toISOString().slice(0, 10),
        minimumTermMonths: 12,
        noticeMonths: 0,
        reminderDays: 60,
      })
    ).json<ContractRow>()
    expect(row.contractEnd!.cancellableBy >= today).toBe(true)
    let reminders = (await call('GET', '/api/contracts/reminders')).json<ContractReminder[]>()
    expect(reminders.some((item) => item.contractId === row.id)).toBe(true)
    expect((await call('POST', `/api/contracts/${row.id}/reminder/dismiss`)).statusCode).toBe(204)
    reminders = (await call('GET', '/api/contracts/reminders')).json<ContractReminder[]>()
    expect(reminders.some((item) => item.contractId === row.id)).toBe(false)
    await call('DELETE', `/api/contracts/${row.id}`)
  })
})
