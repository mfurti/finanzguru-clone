import type { ConfigService } from '@nestjs/config'
import { SchedulerRegistry } from '@nestjs/schedule'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../../src/config/env.schema'
import { ReleaseCheckError } from '../../src/modules/about/release-client'
import {
  MIN_DELAY_MS,
  UpdateCheckScheduler,
  nextCheckDelay,
} from '../../src/modules/about/update-check.scheduler'
import {
  UpdateCheckService,
  type ReleaseSource,
} from '../../src/modules/about/update-check.service'
import { SettingsService } from '../../src/modules/settings/settings.service'
import { createTestDb } from '../helpers/test-db'

const release = {
  version: '0.16.1',
  publishedAt: '2026-12-10T18:00:00Z',
  url: 'https://github.com/owner/project/releases/tag/v0.16.1',
}

function setup(latest = vi.fn<ReleaseSource['latest']>().mockResolvedValue(release)) {
  const settings = new SettingsService(createTestDb())
  // Share the database: SettingsService and the update check read the same user_setting.
  const db = (settings as unknown as { db: ReturnType<typeof createTestDb> }).db
  const updates = new UpdateCheckService(db, settings, { latest })
  return { settings, updates, latest }
}

describe('update check service (016 T013)', () => {
  beforeEach(() => {
    process.env.APP_VERSION = '0.16.0'
  })
  afterEach(() => {
    delete process.env.APP_VERSION
  })

  it('stores the newest release and reports an update', async () => {
    const { updates, latest } = setup()
    const info = await updates.check(new Date('2026-12-11T06:00:00Z'))
    expect(latest).toHaveBeenCalledOnce()
    expect(info).toMatchObject({ status: 'available', failed: false, latest: release })
    expect(updates.state()).toMatchObject({
      outcome: 'ok',
      lastSuccessAt: '2026-12-11T06:00:00.000Z',
    })
  })

  it('a second check within the cooldown sends no request', async () => {
    const { updates, latest } = setup()
    await updates.check(new Date('2026-12-11T06:00:00Z'))
    await updates.check(new Date('2026-12-11T06:00:30Z'))
    expect(latest).toHaveBeenCalledOnce()
    await updates.check(new Date('2026-12-11T06:01:01Z'))
    expect(latest).toHaveBeenCalledTimes(2)
  })

  it('a failure keeps the last good release and is flagged', async () => {
    const latest = vi
      .fn<ReleaseSource['latest']>()
      .mockResolvedValueOnce(release)
      .mockRejectedValueOnce(new ReleaseCheckError('Zu viele Anfragen an die Versionsquelle'))
    const { updates } = setup(latest)
    await updates.check(new Date('2026-12-11T06:00:00Z'))
    const info = await updates.check(new Date('2026-12-12T06:00:00Z'))
    expect(info).toMatchObject({ failed: true, status: 'available', latest: release })
    expect(info?.lastSuccessAt).toBe('2026-12-11T06:00:00.000Z')
    expect(info?.lastAttemptAt).toBe('2026-12-12T06:00:00.000Z')
  })

  it('sends nothing while switched off', async () => {
    const { settings, updates, latest } = setup()
    settings.update({ updateCheck: false })
    expect(await updates.check()).toBeNull()
    expect(latest).not.toHaveBeenCalled()
    expect(updates.info().status).toBe('off')
  })

  it('remembers the dismissed version for the hint', async () => {
    const { settings, updates } = setup()
    await updates.check(new Date('2026-12-11T06:00:00Z'))
    settings.update({ updateHintDismissed: '0.16.1' })
    expect(updates.info().hintDismissed).toBe(true)
  })
})

describe('update check scheduler (016 T013)', () => {
  const config = (env: Env['NODE_ENV']) =>
    ({ get: () => env }) as unknown as ConfigService<Env, true>

  it('plans 24 h after the last attempt, never sooner than one minute', () => {
    const now = new Date('2026-12-11T06:00:00Z')
    expect(nextCheckDelay(null, now)).toBe(MIN_DELAY_MS)
    expect(nextCheckDelay('2026-12-10T12:00:00Z', now)).toBe(6 * 60 * 60 * 1000)
    expect(nextCheckDelay('2026-12-01T12:00:00Z', now)).toBe(MIN_DELAY_MS)
  })

  it('clears the timer when switched off and plans again when switched on', () => {
    const { settings, updates } = setup()
    const scheduler = new UpdateCheckScheduler(
      updates,
      settings,
      new SchedulerRegistry(),
      config('production'),
    )
    scheduler.onModuleInit()
    expect(scheduler.scheduled).toBe(true)
    settings.update({ updateCheck: false })
    expect(scheduler.scheduled).toBe(false)
    settings.update({ updateCheck: true })
    expect(scheduler.scheduled).toBe(true)
    scheduler.onModuleDestroy()
    expect(scheduler.scheduled).toBe(false)
  })

  it('does not check automatically in tests', () => {
    const { settings, updates } = setup()
    const scheduler = new UpdateCheckScheduler(
      updates,
      settings,
      new SchedulerRegistry(),
      config('test'),
    )
    scheduler.onModuleInit()
    expect(scheduler.scheduled).toBe(false)
    scheduler.onModuleDestroy()
  })
})
