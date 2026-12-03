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
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import {
  type CategorizationRuleDto,
  categorizationRuleInput,
  type CategoryNode,
  categoryMoveInput,
  createCategoryInput,
  ruleDraft,
  ruleReorderInput,
  type RulePreviewResult,
  type RuleSuggestionDto,
  updateCategoryInput,
} from '@finance/shared'
import { createZodDto } from 'nestjs-zod'
import { z } from 'zod'
import { CategoriesService } from './categories.service'

class CreateCategoryDto extends createZodDto(createCategoryInput) {}
class CategoryMoveDto extends createZodDto(categoryMoveInput) {}
class UpdateCategoryDto extends createZodDto(
  updateCategoryInput.extend({ parentId: z.string().nullable().optional() }),
) {}
class CreateRuleDto extends createZodDto(categorizationRuleInput) {}
class RuleDraftDto extends createZodDto(ruleDraft) {}
class RuleReorderDto extends createZodDto(ruleReorderInput) {}
class UpdateRuleDto extends createZodDto(
  categorizationRuleInput.partial().extend({ priority: z.number().int().min(1).optional() }),
) {}

@ApiTags('categories')
@Controller()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get('categories')
  tree(): CategoryNode[] {
    return this.categories.tree()
  }

  @Post('categories')
  create(@Body() body: CreateCategoryDto): CategoryNode {
    return this.categories.create(body)
  }

  @Patch('categories/:id')
  update(@Param('id') id: string, @Body() body: UpdateCategoryDto): CategoryNode {
    return this.categories.update(id, body as never)
  }

  /** Moves a subcategory under another main category; takes its colour and kind (016 US5). */
  @Post('categories/:id/move')
  @HttpCode(HttpStatus.OK)
  move(@Param('id') id: string, @Body() body: CategoryMoveDto): CategoryNode[] {
    return this.categories.move(id, body.parentId)
  }

  @Delete('categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string): void {
    this.categories.remove(id)
  }

  @Get('rules')
  rules(): CategorizationRuleDto[] {
    return this.categories.rules()
  }

  @Post('rules')
  createRule(@Body() body: CreateRuleDto): CategorizationRuleDto {
    return this.categories.createRule(body)
  }

  /** Matches and changes a draft rule would cause (006 R6); before `rules/:id`. */
  @Post('rules/preview')
  @HttpCode(HttpStatus.OK)
  preview(@Body() body: RuleDraftDto): RulePreviewResult {
    return this.categories.preview(body)
  }

  /** Every rule id in the new order (006 US3); before `rules/:id`. */
  @Post('rules/reorder')
  @HttpCode(HttpStatus.OK)
  reorder(@Body() body: RuleReorderDto): CategorizationRuleDto[] {
    return this.categories.reorderRules(body.ids)
  }

  /** Open "Regel anlegen?" suggestions (006 US2); before `rules/:id`. */
  @Get('rules/suggestions')
  suggestions(): RuleSuggestionDto[] {
    return this.categories.suggestions()
  }

  @Post('rules/suggestions/:id/accept')
  @HttpCode(HttpStatus.OK)
  acceptSuggestion(@Param('id') id: string): { ruleId: string; applied: number } {
    return this.categories.acceptSuggestion(id)
  }

  @Post('rules/suggestions/:id/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  declineSuggestion(@Param('id') id: string): void {
    this.categories.declineSuggestion(id)
  }

  /** Must be declared before `rules/:id`. */
  @Post('rules/apply')
  @HttpCode(HttpStatus.OK)
  apply(): { updated: number } {
    return this.categories.applyRules()
  }

  @Patch('rules/:id')
  updateRule(@Param('id') id: string, @Body() body: UpdateRuleDto): CategorizationRuleDto {
    return this.categories.updateRule(id, body)
  }

  @Delete('rules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeRule(@Param('id') id: string): void {
    this.categories.removeRule(id)
  }
}
