import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AnalysisCounterparties } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDemoApp } from '../helpers/demo-app'

describe('account analysis counterparties (018 T023)', () => {
  let app: NestFastifyApplication
  let cookie: string

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
  })

  afterAll(async () => {
    await app?.close()
  })

  it('lists payees and payers sorted by sum, without transfers', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/account-analysis/counterparties?range=3y',
      headers: { cookie },
    })
    expect(response.statusCode).toBe(200)
    const body = response.json<AnalysisCounterparties>()
    expect(body.payees.length).toBeGreaterThan(2)
    expect(body.payees[0]!.name).toBe('Demo Hausverwaltung')
    expect(body.payers[0]!.name).toBe('Demo Arbeitgeber GmbH')
    const sums = body.payees.map((row) => row.sumCents)
    expect([...sums].sort((a, b) => b - a)).toEqual(sums)
    expect(body.payees.some((row) => row.name === 'Demo Referenzkonto')).toBe(false)
    for (const row of body.payees)
      expect(Math.abs(row.averageCents * row.count - row.sumCents)).toBeLessThanOrEqual(row.count)
  })
})
