import { Inject, Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { type ReleaseInfo, type UpdateInfo, releaseInfo } from '@finance/shared'
import { eq } from 'drizzle-orm'
import { appVersion } from '../../common/app-version'
import type { Env } from '../../config/env.schema'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import { userSetting } from '../../database/schema'
import { EMPTY_UPDATE_STATE, type UpdateCheckState, updateInfo } from '../../domain/version'
import { SettingsService } from '../settings/settings.service'
import { ReleaseCheckError, ReleaseClient } from './release-client'

export const UPDATE_STATE_KEY = 'update_check.state'
/** "Jetzt prüfen" within this time returns the stored result without a new request (FR-010). */
export const CHECK_COOLDOWN_MS = 60_000
export const RELEASE_CLIENT = Symbol('RELEASE_CLIENT')

/** Source of the newest release; the real one is {@link ReleaseClient}. */
export interface ReleaseSource {
  latest(): ReturnType<ReleaseClient['latest']>
}

/**
 * Update check (016 US3, research R7): compares the running version with the newest published
 * release, keeps the result in `user_setting`, and never fails loudly: a failed attempt keeps
 * the last good release (FR-015). Nothing leaves the server while the check is switched off.
 */
@Injectable()
export class UpdateCheckService {
  private readonly logger = new Logger(UpdateCheckService.name)
  private running: Promise<UpdateInfo> | null = null

  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly settings: SettingsService,
    @Inject(RELEASE_CLIENT) private readonly source: ReleaseSource,
  ) {}

  state(): UpdateCheckState {
    const row = this.db
      .select({ value: userSetting.value })
      .from(userSetting)
      .where(eq(userSetting.key, UPDATE_STATE_KEY))
      .get()
    if (!row?.value) return EMPTY_UPDATE_STATE
    try {
      const value = JSON.parse(row.value) as Partial<UpdateCheckState>
      const release = releaseInfo.safeParse(value.release)
      return {
        lastAttemptAt: typeof value.lastAttemptAt === 'string' ? value.lastAttemptAt : null,
        lastSuccessAt: typeof value.lastSuccessAt === 'string' ? value.lastSuccessAt : null,
        outcome: value.outcome === 'ok' || value.outcome === 'failed' ? value.outcome : 'never',
        release: release.success ? release.data : null,
      }
    } catch {
      return EMPTY_UPDATE_STATE
    }
  }

  /** What Über die App and the hint show. */
  info(): UpdateInfo {
    const settings = this.settings.get()
    return updateInfo({
      enabled: settings.updateCheck,
      dismissed: settings.updateHintDismissed,
      running: appVersion(),
      state: this.state(),
    })
  }

  enabled(): boolean {
    return this.settings.get().updateCheck
  }

  /**
   * One check. Without `force` it is skipped when the last attempt is younger than the
   * cooldown. Concurrent calls share one request. Returns null when switched off.
   */
  async check(now = new Date()): Promise<UpdateInfo | null> {
    if (!this.enabled()) return null
    const last = this.state().lastAttemptAt
    if (last && now.getTime() - Date.parse(last) < CHECK_COOLDOWN_MS) return this.info()
    this.running ??= this.attempt(now).finally(() => {
      this.running = null
    })
    return this.running
  }

  private async attempt(now: Date): Promise<UpdateInfo> {
    const previous = this.state()
    const at = now.toISOString()
    try {
      const release = await this.source.latest()
      this.save({ lastAttemptAt: at, lastSuccessAt: at, outcome: 'ok', release })
    } catch (error) {
      this.logger.warn(
        `Update-Prüfung fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`,
      )
      this.save({ ...previous, lastAttemptAt: at, outcome: 'failed' })
    }
    return this.info()
  }

  private save(state: UpdateCheckState): void {
    const value = JSON.stringify(state)
    this.db
      .insert(userSetting)
      .values({ key: UPDATE_STATE_KEY, value })
      .onConflictDoUpdate({ target: userSetting.key, set: { value } })
      .run()
  }
}

/**
 * Test-only release source (NODE_ENV=test and `UPDATE_CHECK_FAKE_RELEASE`): a fixed release or
 * `fail`, so API and browser tests never reach the network.
 */
export function fakeReleaseSource(value: string): ReleaseSource {
  return {
    latest: async (): Promise<ReleaseInfo> => {
      if (value === 'fail') throw new ReleaseCheckError('Versionsquelle nicht erreichbar')
      return releaseInfo.parse(JSON.parse(value))
    },
  }
}

/** The real release source from `UPDATE_CHECK_REPOSITORY`; the fake one only in tests. */
export const releaseClientProvider = {
  provide: RELEASE_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService<Env, true>): ReleaseSource => {
    const fake = config.get('UPDATE_CHECK_FAKE_RELEASE', { infer: true })
    if (config.get('NODE_ENV', { infer: true }) === 'test' && fake) return fakeReleaseSource(fake)
    return new ReleaseClient(config.get('UPDATE_CHECK_REPOSITORY', { infer: true }))
  },
}
