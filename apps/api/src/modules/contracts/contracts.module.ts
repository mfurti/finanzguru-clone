import { Module } from '@nestjs/common'
import { AccountAnalysisModule } from '../account-analysis/account-analysis.module'
import { OverviewModule } from '../overview/overview.module'
import { ContractsController } from './contracts.controller'
import { ContractsService } from './contracts.service'
import { ExpectedAmountsController, ForecastController } from './forecast.controller'
import { ForecastService } from './forecast.service'

/** Contracts, suggestions, reminders, expected amounts and the Prognose (018 US3, US4). */
@Module({
  imports: [AccountAnalysisModule, OverviewModule],
  controllers: [ContractsController, ForecastController, ExpectedAmountsController],
  providers: [ContractsService, ForecastService],
  exports: [ContractsService, ForecastService],
})
export class ContractsModule {}
