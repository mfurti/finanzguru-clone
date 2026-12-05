import { describe, expect, it } from 'vitest'
import { guessArea } from '../../src/domain/contract-area'
import { isCurrentSeries, type RecurringSeries } from '../../src/domain/recurring'

describe('contract suggestions helpers (018 T014)', () => {
  it.each([
    ['Wohnen › Miete / Wohngeld', 'Hausverwaltung', 'housing'],
    ['Lebenshaltung › Handy', 'Mobil GmbH', 'telecom'],
    ['Shopping und Unterhaltung › Streaming', 'Video AG', 'streaming'],
    [null, 'Stadtwerke Musterstadt', 'energy'],
    [null, 'Fitnessstudio', 'leisure'],
    [null, 'Studierendenwerk Semesterbeitrag', 'education'],
    [null, 'Bäckerei', 'other'],
  ] as const)('guesses %s / %s as %s', (path, counterparty, area) => {
    expect(guessArea(path, counterparty)).toBe(area)
  })

  it('treats a series as current within 1.5 intervals', () => {
    const series = { interval: 'monthly', lastDate: '2026-11-01' } as RecurringSeries
    expect(isCurrentSeries(series, '2026-12-01')).toBe(true)
    expect(isCurrentSeries(series, '2026-12-25')).toBe(false)
  })
})
