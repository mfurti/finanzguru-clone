import {
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import type { AboutDto, UpdateInfo } from '@finance/shared'
import { appVersion, latestMigration } from '../../common/app-version'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import { RefreshService } from '../refresh/refresh.service'
import { UpdateCheckService } from './update-check.service'

@ApiTags('about')
@Controller('about')
export class AboutController {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly refresh: RefreshService,
    private readonly updates: UpdateCheckService,
  ) {}

  /** Über die App (014 US4): version, schema, database size and the last fetch per source. */
  @Get()
  about(): AboutDto {
    const client = this.db.$client
    const pages = Number(client.pragma('page_count', { simple: true }))
    const pageSize = Number(client.pragma('page_size', { simple: true }))
    return {
      version: appVersion(),
      migration: latestMigration().tag,
      databaseBytes: pages * pageSize,
      sources: this.refresh.state().sources,
      update: this.updates.info(),
    }
  }

  /**
   * "Jetzt prüfen" (016 US3): checks now, or returns the stored result within the cooldown.
   * A failing release source is reported in the body (`failed`), never as an error status.
   */
  @Post('update-check')
  @HttpCode(HttpStatus.OK)
  async checkForUpdate(): Promise<UpdateInfo> {
    const info = await this.updates.check()
    if (!info) throw new ConflictException('Update-Prüfung ist ausgeschaltet')
    return info
  }
}
