import { describe, expect, it } from 'vitest'
import {
  EMPTY_UPDATE_STATE,
  compareVersions,
  parseVersion,
  updateInfo,
  type UpdateCheckState,
} from '../../src/domain/version'

const release = {
  version: '0.16.1',
  publishedAt: '2026-12-10T18:00:00Z',
  url: 'https://github.com/owner/repo/releases/tag/v0.16.1',
}
const checked: UpdateCheckState = {
  lastAttemptAt: '2026-12-11T06:00:00Z',
  lastSuccessAt: '2026-12-11T06:00:00Z',
  outcome: 'ok',
  release,
}
const info = (overrides: Partial<Parameters<typeof updateInfo>[0]>) =>
  updateInfo({ enabled: true, dismissed: null, running: '0.16.0', state: checked, ...overrides })

describe('release versions (016 US3)', () => {
  it('accepts plain versions with or without v and nothing else', () => {
    expect(parseVersion('0.16.1')).toEqual({ major: 0, minor: 16, patch: 1 })
    expect(parseVersion('v1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 })
    for (const value of ['1.2', '1.2.3-rc.1', '1.2.3+build', 'sha-abc1234', '', null, undefined]) {
      expect(parseVersion(value), String(value)).toBeNull()
    }
  })

  it('compares numerically, not as text', () => {
    expect(compareVersions(parseVersion('0.10.0')!, parseVersion('0.9.9')!)).toBeGreaterThan(0)
    expect(compareVersions(parseVersion('1.0.0')!, parseVersion('1.0.0')!)).toBe(0)
    expect(compareVersions(parseVersion('1.0.0')!, parseVersion('1.0.1')!)).toBeLessThan(0)
  })
})

describe('update status (data-model.md order)', () => {
  it('off wins over everything', () => {
    expect(info({ enabled: false }).status).toBe('off')
    expect(info({ enabled: false, state: { ...checked, outcome: 'failed' } }).failed).toBe(false)
  })

  it('unknown before the first successful check', () => {
    expect(info({ state: EMPTY_UPDATE_STATE }).status).toBe('unknown')
    expect(info({ state: EMPTY_UPDATE_STATE }).latest).toBeNull()
  })

  it('a local build never reports an update', () => {
    expect(info({ running: '0.0.0' }).status).toBe('development')
    expect(info({ running: 'sha-abc1234' }).status).toBe('development')
  })

  it('available when the release is newer, current otherwise', () => {
    expect(info({}).status).toBe('available')
    expect(info({ running: '0.16.1' }).status).toBe('current')
    expect(info({ running: '0.17.0' }).status).toBe('current')
  })

  it('a failed attempt keeps the last release and is flagged', () => {
    const result = info({ state: { ...checked, outcome: 'failed' } })
    expect(result.failed).toBe(true)
    expect(result.status).toBe('available')
    expect(result.latest).toEqual(release)
  })

  it('the hint stays hidden only for the dismissed version', () => {
    expect(info({ dismissed: '0.16.1' }).hintDismissed).toBe(true)
    expect(info({ dismissed: '0.16.0' }).hintDismissed).toBe(false)
  })
})
