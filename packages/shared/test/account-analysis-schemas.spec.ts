import { describe, expect, it } from 'vitest'
import { analysisQuery, analysisReviewQuery, forecastQuery } from '../src/index'

describe('analysis query (019 R1)', () => {
  it('accepts the range alone and defaults it', () => {
    expect(analysisQuery.parse({}).range).toBe('1y')
    expect(analysisQuery.parse({ range: '6m' })).toMatchObject({ range: '6m' })
  })

  it('accepts a period with both bounds', () => {
    const parsed = analysisQuery.parse({ from: '2026-11-01', to: '2026-11-30' })
    expect(parsed).toMatchObject({ from: '2026-11-01', to: '2026-11-30' })
  })

  it('rejects one-sided, reversed and invalid periods', () => {
    expect(analysisQuery.safeParse({ from: '2026-11-01' }).success).toBe(false)
    expect(analysisQuery.safeParse({ to: '2026-11-30' }).success).toBe(false)
    expect(analysisQuery.safeParse({ from: '2026-12-01', to: '2026-11-30' }).success).toBe(false)
    expect(analysisQuery.safeParse({ from: '2026-02-30', to: '2026-03-01' }).success).toBe(false)
  })

  it('forecast and review queries take a period start', () => {
    expect(forecastQuery.parse({ from: '2027-01-01' })).toMatchObject({
      scope: 'month',
      from: '2027-01-01',
    })
    expect(forecastQuery.parse({}).from).toBeUndefined()
    expect(analysisReviewQuery.safeParse({ scope: 'year' }).success).toBe(false)
    expect(analysisReviewQuery.parse({ from: '2026-11-01' }).scope).toBe('month')
  })
})
