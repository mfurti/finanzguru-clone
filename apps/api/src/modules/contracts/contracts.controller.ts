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
  contractCancel,
  contractInput,
  contractPatch,
  type ContractRow,
  contractsQuery,
  type ContractSummary,
} from '@finance/shared'
import { createZodDto } from 'nestjs-zod'
import { ContractsService } from './contracts.service'

class ContractInputDto extends createZodDto(contractInput) {}
class ContractPatchDto extends createZodDto(contractPatch) {}
class ContractCancelDto extends createZodDto(contractCancel) {}
class ContractsQueryDto extends createZodDto(contractsQuery) {}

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

  @Get(':id')
  get(@Param('id') id: string): ContractRow {
    return this.contracts.get(id)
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
