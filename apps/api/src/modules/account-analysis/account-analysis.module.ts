import { Module } from '@nestjs/common'
import { CashflowModule } from '../cashflow/cashflow.module'
import { OverviewModule } from '../overview/overview.module'
import { AccountAnalysisController } from './account-analysis.controller'
import { AccountAnalysisService } from './account-analysis.service'

/** Analyse for the bank accounts (018). */
@Module({
  imports: [OverviewModule, CashflowModule],
  controllers: [AccountAnalysisController],
  providers: [AccountAnalysisService],
  exports: [AccountAnalysisService],
})
export class AccountAnalysisModule {}
