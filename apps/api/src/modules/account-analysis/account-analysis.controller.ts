import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  type AnalysisCounterparties,
  type AnalysisFlow,
  type AnalysisInterest,
  type AnalysisOverview,
  analysisQuery,
} from '@finance/shared'
import { createZodDto } from 'nestjs-zod'
import { AccountAnalysisService } from './account-analysis.service'

class AnalysisQueryDto extends createZodDto(analysisQuery) {}

/** Analyse tab for the bank accounts (018, contracts/api.md). */
@ApiTags('account-analysis')
@Controller('account-analysis')
export class AccountAnalysisController {
  constructor(private readonly analysis: AccountAnalysisService) {}

  @Get('overview')
  overview(@Query() query: AnalysisQueryDto): AnalysisOverview {
    return this.analysis.overviewData(query)
  }

  @Get('flow')
  flow(@Query() query: AnalysisQueryDto): AnalysisFlow {
    return this.analysis.flow(query)
  }

  @Get('counterparties')
  counterparties(@Query() query: AnalysisQueryDto): AnalysisCounterparties {
    return this.analysis.counterpartyData(query)
  }

  @Get('interest')
  interest(@Query() query: AnalysisQueryDto): AnalysisInterest {
    return this.analysis.interest(query)
  }
}
