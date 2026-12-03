import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { OwnerSettings, OwnerSettingsPatch } from '@finance/shared'
import { SchedulerRegistry } from '@nestjs/schedule'
import type { Env } from '../../config/env.schema'
import { SettingsService } from '../settings/settings.service'
import { UpdateCheckService } from './update-check.service'

const JOB = 'update-check'
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000
/** First check not right at start-up, so a restart loop never floods the release source. */
export const MIN_DELAY_MS = 60_000

/** Delay until the next automatic check: 24 h after the last attempt, at least 1 minute. */
export function nextCheckDelay(lastAttemptAt: string | null, now: Date): number {
  if (!lastAttemptAt) return MIN_DELAY_MS
  const due = Date.parse(lastAttemptAt) + CHECK_INTERVAL_MS - now.getTime()
  return Math.max(MIN_DELAY_MS, Number.isNaN(due) ? 0 : due)
}

/**
 * Plans the daily update check (016 US3, research R7). Switching the check off clears the
 * timer, switching it on plans it again. Tests (NODE_ENV=test) never check automatically.
 */
@Injectable()
export class UpdateCheckScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly automatic: boolean
  private readonly onChange = (_settings: OwnerSettings, patch: OwnerSettingsPatch) => {
    if (this.automatic && patch.updateCheck !== undefined) this.plan()
  }

  constructor(
    private readonly updates: UpdateCheckService,
    private readonly settings: SettingsService,
    private readonly registry: SchedulerRegistry,
    config: ConfigService<Env, true>,
  ) {
    this.automatic = config.get('NODE_ENV', { infer: true }) !== 'test'
  }

  onModuleInit(): void {
    this.settings.events.on('change', this.onChange)
    if (this.automatic) this.plan()
  }

  onModuleDestroy(): void {
    this.settings.events.off('change', this.onChange)
    this.clear()
  }

  get scheduled(): boolean {
    return this.registry.doesExist('timeout', JOB)
  }

  plan(now = new Date()): void {
    this.clear()
    if (!this.updates.enabled()) return
    const timer = setTimeout(
      () => void this.tick(),
      nextCheckDelay(this.updates.state().lastAttemptAt, now),
    )
    timer.unref?.()
    this.registry.addTimeout(JOB, timer)
  }

  /** One automatic check; failures are kept in the state, then the next one is planned. */
  async tick(): Promise<void> {
    try {
      await this.updates.check()
    } finally {
      this.plan()
    }
  }

  private clear(): void {
    if (this.scheduled) this.registry.deleteTimeout(JOB)
  }
}
