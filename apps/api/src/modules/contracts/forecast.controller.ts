import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  type AnalysisForecast,
  type AnalysisReview,
  analysisReviewQuery,
  type ExpectedAmountDto,
  expectedAmountInput,
  expectedAmountPatch,
  forecastQuery,
} from '@finance/shared'
import { createZodDto } from 'nestjs-zod'
import { ForecastService } from './forecast.service'

class ForecastQueryDto extends createZodDto(forecastQuery) {}
class ReviewQueryDto extends createZodDto(analysisReviewQuery) {}
class ExpectedAmountInputDto extends createZodDto(expectedAmountInput) {}
class ExpectedAmountPatchDto extends createZodDto(expectedAmountPatch) {}

/** Prognose of the Analyse tab (018 US4, contracts/api.md). */
@ApiTags('account-analysis')
@Controller('account-analysis')
export class ForecastController {
  constructor(private readonly forecast: ForecastService) {}

  @Get('forecast')
  get(@Query() query: ForecastQueryDto): AnalysisForecast {
    return this.forecast.forecast(query)
  }

  /** Past month or year: actual next to the forecast "as of day 5" (019 R4). */
  @Get('forecast/review')
  review(@Query() query: ReviewQueryDto): AnalysisReview {
    return this.forecast.review(query)
  }
}

/** One-off amounts the owner expects (018 FR-018). */
@ApiTags('expected-amounts')
@Controller('expected-amounts')
export class ExpectedAmountsController {
  constructor(private readonly forecast: ForecastService) {}

  @Get()
  list(): ExpectedAmountDto[] {
    return this.forecast.activeAmounts()
  }

  @Post()
  create(@Body() body: ExpectedAmountInputDto): ExpectedAmountDto {
    return this.forecast.createAmount(body)
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: ExpectedAmountPatchDto): ExpectedAmountDto {
    return this.forecast.updateAmount(id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): void {
    this.forecast.removeAmount(id)
  }
}
