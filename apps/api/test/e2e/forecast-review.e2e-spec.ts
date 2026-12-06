import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { AnalysisForecast, AnalysisReview } from '@finance/shared'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_END } from '../../src/database/demo'
import { addDays, addMonths, periodBounds } from '../../src/domain/period'
import { ForecastService } from '../../src/modules/contracts/forecast.service'
import { createDemoApp } from '../helpers/demo-app'

describe('forecast review of past periods (019 T013)', () => {
  let app: NestFastifyApplication
  let cookie: string

  beforeAll(async () => {
    ;({ app, cookie } = await createDemoApp())
  })

  afterAll(async () => {
    await app?.close()
  })

  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } })
  /** The last complete demo month and the five before it. */
  const demoMonths = () => {
    const last = periodBounds('month', addMonths(DEMO_END, -1))
    return Array.from({ length: 6 }, (_, i) => periodBounds('month', addMonths(last.from, -i)))
  }

  it('shows the actual month next to the forecast as of day 5', async () => {
    const month = demoMonths()[0]!
    const response = await get(
      `/api/account-analysis/forecast/review?scope=month&from=${month.from}`,
    )
    expect(response.statusCode).toBe(200)
    const body = response.json<AnalysisReview>()
    expect(body).toMatchObject({ scope: 'month', from: month.from, to: month.to, reason: null })
    expect(body.asOfDate).toBe(addDays(month.from, 4))
    expect(body.actual.rows.every((row) => row.expectedCents === 0)).toBe(true)
    expect(body.actual.today).toBe(month.to)
    expect(body.asOf!.today).toBe(body.asOfDate)
    expect(body.asOf!.rows.some((row) => row.expectedCents > 0)).toBe(true)
    expect(typeof body.inRange).toBe('boolean')
    expect(body.months).toEqual([])
  })

  it('equals the forecast computed on day 5 for 6 demo months (SC-004)', async () => {
    const service = app.get(ForecastService)
    for (const month of demoMonths()) {
      const body = (
        await get(`/api/account-analysis/forecast/review?scope=month&from=${month.from}`)
      ).json<AnalysisReview>()
      const onThatDay: AnalysisForecast = service.forecast(
        { accounts: undefined, scope: 'month' },
        addDays(month.from, 4),
      )
      expect(body.asOf).toEqual(onThatDay)
    }
  })

  it('reports no data before the first booking', async () => {
    const body = (
      await get('/api/account-analysis/forecast/review?scope=month&from=2000-01-01')
    ).json<AnalysisReview>()
    expect(body.asOf).toBeNull()
    expect(body.reason).toBe('no-data')
    expect(body.inRange).toBeNull()
  })

  it('compares a past year month by month', async () => {
    const year = Number(DEMO_END.slice(0, 4)) - 1
    const response = await get(
      `/api/account-analysis/forecast/review?scope=year&from=${year}-01-01`,
    )
    expect(response.statusCode).toBe(200)
    const body = response.json<AnalysisReview>()
    expect(body.scope).toBe('year')
    expect(body.months).toHaveLength(12)
    expect(body.months[0]!.from).toBe(`${year}-01-01`)
    const withForecast = body.months.filter((month) => month.expectedBalanceCents !== null)
    expect(withForecast.length).toBeGreaterThan(0)
    expect(body.actual.surplusCents.total).toBe(
      body.months.reduce((sum, month) => sum + month.actualSurplusCents, 0),
    )
  })

  it('rejects a period that has not ended', async () => {
    const today = new Date().toISOString().slice(0, 10)
    const current = periodBounds('month', today)
    expect(
      (await get(`/api/account-analysis/forecast/review?scope=month&from=${current.from}`))
        .statusCode,
    ).toBe(400)
    expect((await get('/api/account-analysis/forecast/review?scope=month')).statusCode).toBe(400)
  })
})
