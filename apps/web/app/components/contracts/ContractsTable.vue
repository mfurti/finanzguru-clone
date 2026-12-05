<script setup lang="ts">
/**
 * List of contracts (018 US3): area, rhythm, amount, monthly equivalent, next payment and
 * last day to cancel; insurance rows link to Versicherung and have no actions.
 */
import { type ContractRow, formatDate } from '@finance/shared'

defineProps<{ rows: ContractRow[] }>()
const emit = defineEmits<{ open: [row: ContractRow] }>()
const { t } = useI18n()

function select(row: ContractRow): void {
  if (row.source === 'insurance') void navigateTo('/insurance')
  else emit('open', row)
}
</script>

<template>
  <UCard data-testid="contracts-list">
    <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <table class="w-full min-w-[720px] text-sm">
        <thead class="text-left text-muted">
          <tr class="border-b border-default">
            <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium">
              {{ t('contracts.columns.name') }}
            </th>
            <th class="py-2 pr-2 font-medium">{{ t('contracts.columns.area') }}</th>
            <th class="py-2 pr-2 font-medium">{{ t('contracts.columns.interval') }}</th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('contracts.columns.amount') }}</th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('contracts.columns.monthly') }}</th>
            <th class="py-2 pr-2 font-medium">{{ t('contracts.columns.next') }}</th>
            <th class="py-2 font-medium">{{ t('contracts.columns.cancellableBy') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td colspan="7" class="py-6 text-center text-muted">{{ t('contracts.empty') }}</td>
          </tr>
          <tr
            v-for="row in rows"
            :key="row.id"
            class="cursor-pointer border-b border-default last:border-0 hover:bg-(--app-card-hover)"
            :data-testid="`contract-row-${row.id}`"
            @click="select(row)"
          >
            <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
              <span class="font-medium">{{
                row.insuranceType ? t(`insurance.types.${row.insuranceType}`) : row.name
              }}</span>
              <UBadge
                v-if="row.source === 'insurance'"
                size="sm"
                color="neutral"
                variant="soft"
                class="ml-2"
                :label="t('contracts.fromInsurance')"
                data-testid="contract-insurance-badge"
              />
              <UBadge
                v-if="row.priceChange"
                size="sm"
                :color="row.priceChange.toCents > row.priceChange.fromCents ? 'warning' : 'success'"
                variant="soft"
                class="ml-2"
                :label="
                  row.priceChange.toCents > row.priceChange.fromCents
                    ? t('contracts.pricier')
                    : t('contracts.cheaper')
                "
              />
              <div class="text-xs text-muted">{{ row.counterparty }}</div>
            </td>
            <td class="py-2 pr-2">{{ t(`contracts.areas.${row.area}`) }}</td>
            <td class="py-2 pr-2">{{ t(`insurance.intervals.${row.interval}`) }}</td>
            <td class="py-2 pr-2 text-right"><Money :cents="row.amountCents" /></td>
            <td class="py-2 pr-2 text-right"><Money :cents="row.monthlyCents" /></td>
            <td class="py-2 pr-2 whitespace-nowrap">
              {{ row.nextPaymentDate ? formatDate(row.nextPaymentDate) : '–' }}
            </td>
            <td class="py-2 whitespace-nowrap">
              <template v-if="row.status === 'cancelled' || row.cancelledAt">
                {{ t('contracts.endsOn', { date: formatDate(row.endDate ?? '') }) }}
              </template>
              <template v-else-if="row.contractEnd">
                {{ formatDate(row.contractEnd.cancellableBy) }}
              </template>
              <span v-else class="text-muted">–</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </UCard>
</template>
