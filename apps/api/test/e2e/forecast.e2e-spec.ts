import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AnalysisForecast, AnalysisOverview, ExpectedAmountDto } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_END } from '../../src/database/demo'
import { AccountAnalysisService } from '../../src/modules/account-analysis/account-analysis.service'
import { ForecastService } from '../../src/modules/contracts/forecast.service'
import { OverviewService } from '../../src/modules/overview/overview.service'
import { createDemoApp } from '../helpers/demo-app'

describe('forecast and expected amounts (018 T019)', () => {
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

  it('returns the month with actual and expected parts', async () => {
    const response = await call('GET', '/api/account-analysis/forecast')
    expect(response.statusCode).toBe(200)
    const body = response.json<AnalysisForecast>()
    expect(body.scope).toBe('month')
    expect(body.rows.some((row) => row.key === 'variable')).toBe(true)
    expect(body.surplusCents.total).toBe(body.incomeCents.total - body.expenseCents.total)
    expect(body.expectedBalanceCents).toBe(
      body.balanceTodayCents +
        body.incomeCents.expected -
        body.expenseCents.expected -
        body.savingCents.expected,
    )
    expect(body.course.at(-1)!.date).toBe(body.to)
    const year = (
      await call('GET', '/api/account-analysis/forecast?scope=year')
    ).json<AnalysisForecast>()
    expect(year.scope).toBe('year')
    expect(year.to >= body.to).toBe(true)
    expect((await call('GET', '/api/account-analysis/forecast?scope=week')).statusCode).toBe(400)
  })

  it('fills the expected month end in the overview', async () => {
    const overview = (await call('GET', '/api/account-analysis/overview')).json<AnalysisOverview>()
    const forecast = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
    expect(overview.expectedMonthEndCents).toBe(forecast.expectedBalanceCents)
  })

  it('adds an expected amount to the forecast and warns below the limit', async () => {
    const before = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
    const date = before.to
    const created = await call('POST', '/api/expected-amounts', {
      label: 'Weihnachtsgeld',
      amountCents: 8000,
      direction: 'in',
      date,
    })
    expect(created.statusCode).toBe(201)
    const amount = created.json<ExpectedAmountDto>()
    expect(
      (await call('GET', '/api/expected-amounts')).json<ExpectedAmountDto[]>().map((a) => a.id),
    ).toContain(amount.id)
    const after = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
    expect(after.rows.find((row) => row.key === `expected:${amount.id}`)).toMatchObject({
      label: 'Weihnachtsgeld',
      kind: 'income',
      expectedCents: 8000,
    })
    expect(after.expectedBalanceCents).toBe(before.expectedBalanceCents + 8000)
    expect(
      (await call('PATCH', `/api/expected-amounts/${amount.id}`, { amountCents: 9000 })).statusCode,
    ).toBe(200)
    expect(
      (
        await call('POST', '/api/expected-amounts', {
          label: '',
          amountCents: 1,
          direction: 'in',
          date,
        })
      ).statusCode,
    ).toBe(400)
    expect((await call('DELETE', `/api/expected-amounts/${amount.id}`)).statusCode).toBe(204)
    expect((await call('DELETE', `/api/expected-amounts/${amount.id}`)).statusCode).toBe(404)

    await call('PATCH', '/api/settings', { forecastLowerLimitCents: after.lowest.balanceCents + 1 })
    const limited = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
    expect(limited.belowLimit).toBe(true)
    await call('PATCH', '/api/settings', { forecastLowerLimitCents: null })
  })

  it('lets an expected amount expire 7 days after its date', () => {
    const service = app.get(ForecastService)
    const amount = service.createAmount({
      label: 'Alt',
      amountCents: 500,
      direction: 'out',
      date: '2026-01-10',
    })
    expect(service.activeAmounts('2026-01-17').map((a) => a.id)).toContain(amount.id)
    expect(service.activeAmounts('2026-01-18').map((a) => a.id)).not.toContain(amount.id)
    service.removeAmount(amount.id)
  })

  // SC-004: on day 5 of each of the last 6 completed demo months, the range holds the
  // actual month-end balance in at least 4 of them.
  it('forecast range holds the actual month end in at least 4 of 6 demo months', () => {
    const forecast = app.get(ForecastService)
    const analysis = app.get(AccountAnalysisService)
    const overview = app.get(OverviewService)
    const accounts = analysis.bankAccounts()
    let hits = 0
    for (let back = 1; back <= 6; back++) {
      const d = new Date(`${DEMO_END}T00:00:00Z`)
      d.setUTCDate(5)
      d.setUTCMonth(d.getUTCMonth() - back)
      const today = d.toISOString().slice(0, 10)
      const result = forecast.forecast({ accounts: undefined, scope: 'month' }, today)
      const actual = accounts.reduce(
        (sum, acc) =>
          sum +
          (overview.dailyTotals([{ id: acc.id, type: acc.type }], {
            from: result.to,
            to: result.to,
          })[0]?.valueCents ?? 0),
        0,
      )
      if (result.rangeCents && actual >= result.rangeCents.low && actual <= result.rangeCents.high)
        hits++
    }
    expect(hits).toBeGreaterThanOrEqual(4)
  })
})
