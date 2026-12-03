import { describe, expect, it } from 'vitest'
import {
  DEFAULT_OWNER_SETTINGS,
  categoryMoveInput,
  churchTaxRate,
  ownerSettings,
  ownerSettingsPatch,
  updateInfo,
} from '../src/index'

describe('owner settings (014)', () => {
  it('defaults are a valid settings object', () => {
    expect(ownerSettings.parse(DEFAULT_OWNER_SETTINGS)).toEqual(DEFAULT_OWNER_SETTINGS)
  })

  it('accepts a partial patch and rejects bad values and unknown keys', () => {
    expect(ownerSettingsPatch.parse({ density: 'compact' })).toEqual({ density: 'compact' })
    expect(ownerSettingsPatch.safeParse({ budgetMonthStart: 29 }).success).toBe(false)
    expect(ownerSettingsPatch.safeParse({ budgetMonthStart: 0 }).success).toBe(false)
    expect(ownerSettingsPatch.safeParse({ autoLogoutMinutes: 20 }).success).toBe(false)
    expect(ownerSettingsPatch.safeParse({ autoLogoutMinutes: 15 }).success).toBe(true)
    expect(
      ownerSettingsPatch.safeParse({ refreshSchedule: { mode: 'daily', time: '24:00', hours: 1 } })
        .success,
    ).toBe(false)
    expect(ownerSettingsPatch.safeParse({ unknown: true }).success).toBe(false)
  })

  it('church tax is 8 % in BY/BW, 9 % elsewhere, 0 when off', () => {
    expect(churchTaxRate('none')).toBe('0')
    expect(churchTaxRate('BY')).toBe('0.08')
    expect(churchTaxRate('BW')).toBe('0.08')
    expect(churchTaxRate('other')).toBe('0.09')
  })
})

describe('016 schemas', () => {
  it('update check is on by default and the dismissed version is a plain release version', () => {
    expect(DEFAULT_OWNER_SETTINGS.updateCheck).toBe(true)
    expect(DEFAULT_OWNER_SETTINGS.updateHintDismissed).toBeNull()
    expect(ownerSettingsPatch.safeParse({ updateHintDismissed: '0.16.1' }).success).toBe(true)
    expect(ownerSettingsPatch.safeParse({ updateHintDismissed: 'v0.16.1' }).success).toBe(false)
    expect(ownerSettingsPatch.safeParse({ updateHintDismissed: '0.16.1-rc.1' }).success).toBe(false)
  })

  it('update info has one of the five states and an optional release', () => {
    const base = {
      failed: false,
      running: '0.16.0',
      lastSuccessAt: null,
      lastAttemptAt: null,
      hintDismissed: false,
    }
    expect(updateInfo.safeParse({ ...base, status: 'unknown', latest: null }).success).toBe(true)
    expect(
      updateInfo.safeParse({
        ...base,
        status: 'available',
        latest: {
          version: '0.16.1',
          publishedAt: '2026-12-10T18:00:00Z',
          url: 'https://example.com/r',
        },
      }).success,
    ).toBe(true)
    expect(updateInfo.safeParse({ ...base, status: 'stale', latest: null }).success).toBe(false)
  })

  it('category move needs a target id and nothing else', () => {
    expect(categoryMoveInput.safeParse({ parentId: 'abc' }).success).toBe(true)
    expect(categoryMoveInput.safeParse({ parentId: '' }).success).toBe(false)
    expect(categoryMoveInput.safeParse({ parentId: 'abc', color: 'red' }).success).toBe(false)
  })
})
