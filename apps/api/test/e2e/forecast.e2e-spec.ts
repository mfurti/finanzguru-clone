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

  describe('next period projection (019 T012)', () => {
    const next = (from: string) => {
      const date = new Date(`${from}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() + 1)
      return date.toISOString().slice(0, 10)
    }

    it('starts at the expected end of this period and has no actual parts', async () => {
      const current = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
      expect(current.mode).toBe('current')
      const response = await call('GET', `/api/account-analysis/forecast?from=${next(current.to)}`)
      expect(response.statusCode).toBe(200)
      const body = response.json<AnalysisForecast>()
      expect(body.mode).toBe('next')
      expect(body.from).toBe(next(current.to))
      expect(body.today).toBe(current.to)
      expect(body.balanceTodayCents).toBe(current.expectedBalanceCents)
      expect(body.rows.every((row) => row.actualCents === 0)).toBe(true)
      expect(body.course.filter((point) => point.actual)).toHaveLength(1)
      expect(body.rows.find((row) => row.key === 'variable')!.expectedCents).toBeGreaterThan(0)
    })

    it('counts a payment due on the last day of this period only once', async () => {
      const current = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
      const nextFrom = next(current.to)
      const fixed = (body: AnalysisForecast) =>
        body.rows
          .filter((row) => row.kind === 'fixed')
          .reduce((sum, row) => sum + row.expectedCents, 0)
      const before = {
        current: fixed(current),
        next: fixed(
          (
            await call('GET', `/api/account-analysis/forecast?from=${nextFrom}`)
          ).json<AnalysisForecast>(),
        ),
      }
      const contract = (
        await call('POST', '/api/contracts', {
          name: 'Test Monatsende',
          counterparty: 'Test Monatsende GmbH',
          area: 'other',
          amountCents: 1234,
          interval: 'monthly',
          startDate: current.to,
        })
      ).json<{ id: string }>()
      const amount = (
        await call('POST', '/api/expected-amounts', {
          label: 'Test Rechnung',
          amountCents: 5000,
          direction: 'out',
          date: current.to,
        })
      ).json<ExpectedAmountDto>()
      try {
        const after = {
          current: fixed(
            (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>(),
          ),
          next: fixed(
            (
              await call('GET', `/api/account-analysis/forecast?from=${nextFrom}`)
            ).json<AnalysisForecast>(),
          ),
        }
        // This period: contract and invoice on its last day.
        expect(after.current - before.current).toBe(1234 + 5000)
        // Next period: only the contract's next monthly payment, the invoice not again.
        expect(after.next - before.next).toBe(1234)
      } finally {
        await call('DELETE', `/api/contracts/${contract.id}`)
        await call('DELETE', `/api/expected-amounts/${amount.id}`)
      }
    })

    it('rejects a period two steps ahead or in the past', async () => {
      const current = (await call('GET', '/api/account-analysis/forecast')).json<AnalysisForecast>()
      const afterNext = (
        await call('GET', `/api/account-analysis/forecast?from=${next(current.to)}`)
      ).json<AnalysisForecast>()
      expect(
        (await call('GET', `/api/account-analysis/forecast?from=${next(afterNext.to)}`)).statusCode,
      ).toBe(400)
      expect((await call('GET', '/api/account-analysis/forecast?from=2020-01-01')).statusCode).toBe(
        400,
      )
      expect(
        (
          await call('GET', `/api/account-analysis/forecast?from=${current.from}`)
        ).json<AnalysisForecast>().mode,
      ).toBe('current')
    })
  })
})
