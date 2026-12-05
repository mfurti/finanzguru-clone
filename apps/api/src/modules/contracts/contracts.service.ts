import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import {
  contractEnd,
  type ContractInput,
  contractInput,
  type ContractRow,
  type ContractRowArea,
  type ContractSummary,
  INTERVAL_MONTHS,
  monthlyEquivalentCents,
  nextPaymentDate,
} from '@finance/shared'
import { asc, eq } from 'drizzle-orm'
import { DB } from '../../database/database.constants'
import type { AppDatabase } from '../../database/drizzle.module'
import { account, category, contract, insuranceContract } from '../../database/schema'
import { ratio } from '../../domain/money'
import { addDays, todayIso } from '../../domain/period'
import { AccountAnalysisService } from '../account-analysis/account-analysis.service'

type ContractRecord = typeof contract.$inferSelect

/** Contracts of the owner plus insurance premiums as read-only rows (018 US3, R5). */
@Injectable()
export class ContractsService {
  constructor(
    @Inject(DB) private readonly db: AppDatabase,
    private readonly analysis: AccountAnalysisService,
  ) {}

  private status(row: { cancelledAt?: string | null; endDate: string | null }, today: string) {
    const ended = !!row.endDate && row.endDate < today
    return ('cancelledAt' in row ? !!row.cancelledAt && ended : ended) ? 'cancelled' : 'active'
  }

  toRow(row: ContractRecord, today: string, lastPaymentDate: string | null = null): ContractRow {
    const status = this.status(row, today)
    return {
      id: row.id,
      source: 'contract',
      insuranceId: null,
      insuranceType: null,
      name: row.name,
      counterparty: row.counterparty,
      area: row.area,
      categoryId: row.categoryId,
      amountCents: row.amountCents,
      direction: row.direction,
      interval: row.interval,
      accountId: row.accountId,
      startDate: row.startDate,
      minimumTermMonths: row.minimumTermMonths,
      noticeMonths: row.noticeMonths,
      renewal: row.renewal,
      renewalMonths: row.renewalMonths,
      contractNumber: row.contractNumber,
      note: row.note,
      reminderDays: row.reminderDays,
      cancelledAt: row.cancelledAt,
      endDate: row.endDate,
      status,
      monthlyCents: monthlyEquivalentCents(row.amountCents, row.interval),
      nextPaymentDate:
        status === 'cancelled'
          ? null
          : this.withinEnd(nextPaymentDate(row, lastPaymentDate, today), row.endDate),
      contractEnd: status === 'cancelled' || row.cancelledAt ? null : contractEnd(row, today),
      priceChange: null,
    }
  }

  private withinEnd(date: string, endDate: string | null): string | null {
    return endDate && date > endDate ? null : date
  }

  /** Insurance contracts as read-only rows in the area "Versicherungen" (FR-013). */
  insuranceRows(today: string): ContractRow[] {
    return this.db
      .select()
      .from(insuranceContract)
      .orderBy(asc(insuranceContract.provider))
      .all()
      .map((row) => {
        const status = this.status({ endDate: row.endDate }, today)
        return {
          id: `insurance:${row.id}`,
          source: 'insurance' as const,
          insuranceId: row.id,
          insuranceType: row.type,
          name: row.provider,
          counterparty: row.provider,
          area: 'insurance' as const,
          categoryId: row.linkedCategoryId,
          amountCents: row.premiumCents,
          direction: 'out' as const,
          interval: row.interval,
          accountId: null,
          startDate: row.startDate,
          minimumTermMonths: null,
          noticeMonths: 0,
          renewal: 'monthly' as const,
          renewalMonths: null,
          contractNumber: row.contractNumber,
          note: row.notes,
          reminderDays: 0,
          cancelledAt: null,
          endDate: row.endDate,
          status,
          monthlyCents: monthlyEquivalentCents(row.premiumCents, row.interval),
          nextPaymentDate:
            status === 'cancelled'
              ? null
              : this.withinEnd(nextPaymentDate(row, null, today), row.endDate),
          contractEnd: null,
          priceChange: null,
        }
      })
  }

  records(): ContractRecord[] {
    return this.db.select().from(contract).orderBy(asc(contract.name)).all()
  }

  list(status: 'active' | 'cancelled', today = todayIso()): ContractRow[] {
    return [
      ...this.records().map((row) => this.toRow(row, today)),
      ...this.insuranceRows(today),
    ].filter((row) => row.status === status)
  }

  get(id: string, today = todayIso()): ContractRow {
    return this.toRow(this.record(id), today)
  }

  record(id: string): ContractRecord {
    const row = this.db.select().from(contract).where(eq(contract.id, id)).get()
    if (!row) throw new NotFoundException('Vertrag nicht gefunden')
    return row
  }

  private check(input: ContractInput): void {
    if (input.categoryId) {
      const found = this.db.select().from(category).where(eq(category.id, input.categoryId)).get()
      if (!found) throw new BadRequestException('Kategorie nicht gefunden')
    }
    if (input.accountId) {
      const found = this.db.select().from(account).where(eq(account.id, input.accountId)).get()
      if (!found) throw new BadRequestException('Konto nicht gefunden')
    }
  }

  private values(input: ContractInput) {
    return {
      name: input.name,
      counterparty: input.counterparty,
      area: input.area,
      categoryId: input.categoryId ?? null,
      amountCents: input.amountCents,
      direction: input.direction,
      interval: input.interval,
      accountId: input.accountId ?? null,
      startDate: input.startDate,
      minimumTermMonths: input.minimumTermMonths ?? null,
      noticeMonths: input.noticeMonths,
      renewal: input.renewal,
      renewalMonths: input.renewalMonths ?? null,
      contractNumber: input.contractNumber || null,
      note: input.note || null,
      reminderDays: input.reminderDays,
    }
  }

  create(input: ContractInput, today = todayIso()): ContractRow {
    this.check(input)
    return this.toRow(this.db.insert(contract).values(this.values(input)).returning().get(), today)
  }

  /** Merges the patch into the stored contract and validates the result as a whole. */
  update(id: string, patch: Record<string, unknown>, today = todayIso()): ContractRow {
    const current = this.record(id)
    const parsed = contractInput.safeParse({ ...this.values(current as ContractInput), ...patch })
    if (!parsed.success) throw new BadRequestException(parsed.error.issues)
    this.check(parsed.data)
    const row = this.db
      .update(contract)
      .set(this.values(parsed.data))
      .where(eq(contract.id, id))
      .returning()
      .get()
    return this.toRow(row, today)
  }

  cancel(id: string, endDate: string, today = todayIso()): ContractRow {
    const current = this.record(id)
    if (endDate < current.startDate)
      throw new BadRequestException('Ende muss nach dem Beginn liegen')
    const row = this.db
      .update(contract)
      .set({ cancelledAt: new Date().toISOString(), endDate })
      .where(eq(contract.id, id))
      .returning()
      .get()
    return this.toRow(row, today)
  }

  remove(id: string): void {
    this.record(id)
    this.db.delete(contract).where(eq(contract.id, id)).run()
  }

  /** Totals of active outgoing contracts and insurance premiums (SC-005). */
  summary(today = todayIso()): ContractSummary {
    const rows = this.list('active', today).filter((row) => row.direction === 'out')
    const monthly = rows.reduce((sum, row) => sum + row.monthlyCents, 0)
    const yearly = rows.reduce(
      (sum, row) => sum + row.amountCents * (12 / INTERVAL_MONTHS[row.interval]),
      0,
    )
    const months = this.analysis
      .flow({ range: '1y', accounts: undefined }, today)
      .months.filter((month) => !month.isCurrent)
    const income = months.reduce((sum, month) => sum + month.incomeCents, 0)
    const avgIncome = months.length > 0 ? Number(ratio(income, months.length, 0)) : 0
    const soon = addDays(today, 60)
    const byArea = new Map<ContractRowArea, number>()
    for (const row of rows) byArea.set(row.area, (byArea.get(row.area) ?? 0) + row.monthlyCents)
    return {
      monthlyCents: monthly,
      yearlyCents: yearly,
      incomeShare: ratio(monthly, avgIncome, 6),
      cancellableSoon: rows.filter(
        (row) => row.contractEnd && row.contractEnd.cancellableBy <= soon,
      ).length,
      byArea: [...byArea]
        .map(([area, monthlyCents]) => ({ area, monthlyCents }))
        .sort((a, b) => b.monthlyCents - a.monthlyCents),
    }
  }
}
