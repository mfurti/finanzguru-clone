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
  type ContractDetail,
  contractLinkInput,
  type ContractReminder,
  contractCancel,
  contractInput,
  contractPatch,
  type ContractRow,
  contractsQuery,
  type ContractSuggestion,
  type ContractSummary,
} from '@finance/shared'
import { createZodDto } from 'nestjs-zod'
import { ContractsService } from './contracts.service'

class ContractInputDto extends createZodDto(contractInput) {}
class ContractPatchDto extends createZodDto(contractPatch) {}
class ContractCancelDto extends createZodDto(contractCancel) {}
class ContractsQueryDto extends createZodDto(contractsQuery) {}
class ContractLinkDto extends createZodDto(contractLinkInput) {}

/** Contracts like Finanzguru (018 US3, contracts/api.md). */
@ApiTags('contracts')
@Controller('contracts')
export class ContractsController {
  constructor(private readonly contracts: ContractsService) {}

  @Get()
  list(@Query() query: ContractsQueryDto): ContractRow[] {
    return this.contracts.list(query.status)
  }

  @Get('summary')
  summary(): ContractSummary {
    return this.contracts.summary()
  }

  @Get('suggestions')
  suggestions(): ContractSuggestion[] {
    return this.contracts.suggestions()
  }

  @Post('suggestions/:key/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismissSuggestion(@Param('key') key: string): void {
    this.contracts.dismissSuggestion(key)
  }

  @Get('reminders')
  reminders(): ContractReminder[] {
    return this.contracts.reminders()
  }

  @Get(':id')
  get(@Param('id') id: string): ContractDetail {
    return this.contracts.detail(id)
  }

  @Post(':id/links')
  @HttpCode(HttpStatus.NO_CONTENT)
  link(@Param('id') id: string, @Body() body: ContractLinkDto): void {
    this.contracts.setLink(id, body)
  }

  @Delete(':id/links/:transactionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  unlink(@Param('id') id: string, @Param('transactionId') transactionId: string): void {
    this.contracts.clearLink(id, transactionId)
  }

  @Post(':id/reminder/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismissReminder(@Param('id') id: string): void {
    this.contracts.dismissReminder(id)
  }

  @Post()
  create(@Body() body: ContractInputDto): ContractRow {
    return this.contracts.create(body)
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: ContractPatchDto): ContractRow {
    return this.contracts.update(id, body)
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: ContractCancelDto): ContractRow {
    return this.contracts.cancel(id, body.endDate)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): void {
    this.contracts.remove(id)
  }
}
