import { Module } from '@nestjs/common'
import { AccountAnalysisModule } from '../account-analysis/account-analysis.module'
import { ContractsController } from './contracts.controller'
import { ContractsService } from './contracts.service'

/** Contracts, suggestions, reminders and expected amounts (018 US3, US4). */
@Module({
  imports: [AccountAnalysisModule],
  controllers: [ContractsController],
  providers: [ContractsService],
  exports: [ContractsService],
})
export class ContractsModule {}
