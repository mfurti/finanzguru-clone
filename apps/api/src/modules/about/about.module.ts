import { Module } from '@nestjs/common'
import { RefreshModule } from '../refresh/refresh.module'
import { AboutController } from './about.controller'
import { UpdateCheckScheduler } from './update-check.scheduler'
import { UpdateCheckService, releaseClientProvider } from './update-check.service'

@Module({
  imports: [RefreshModule],
  controllers: [AboutController],
  providers: [UpdateCheckService, UpdateCheckScheduler, releaseClientProvider],
})
export class AboutModule {}
