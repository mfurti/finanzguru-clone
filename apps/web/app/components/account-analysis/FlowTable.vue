<script setup lang="ts">
/** Months newest first with income, expenses, saved, saldo, savings rate and prior-year change (018 US2). */
import type { FlowMonth } from '@finance/shared'

const props = defineProps<{ months: FlowMonth[] }>()
const emit = defineEmits<{ select: [month: FlowMonth] }>()
const { t } = useI18n()
const rows = computed(() => [...props.months].reverse())
</script>

<template>
  <UCard data-testid="flow-table">
    <template #header>
      <h2 class="font-semibold">{{ t('accountAnalysis.flow.table') }}</h2>
    </template>
    <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <table class="w-full min-w-[640px] text-sm">
        <thead class="text-left text-muted">
          <tr class="border-b border-default">
            <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium">
              {{ t('accountAnalysis.flow.month') }}
            </th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('accountAnalysis.flow.income') }}</th>
            <th class="py-2 pr-2 text-right font-medium">
              {{ t('accountAnalysis.flow.consumption') }}
            </th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('accountAnalysis.flow.saved') }}</th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('accountAnalysis.flow.saldo') }}</th>
            <th class="py-2 pr-2 text-right font-medium">
              {{ t('accountAnalysis.kpi.savingsRate') }}
            </th>
            <th class="py-2 text-right font-medium">{{ t('accountAnalysis.flow.yoy') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.from"
            class="cursor-pointer border-b border-default last:border-0 hover:bg-(--app-card-hover)"
            :data-testid="`flow-row-${row.from}`"
            @click="emit('select', row)"
          >
            <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 whitespace-nowrap">
              {{ row.label }}
            </td>
            <td class="py-2 pr-2 text-right"><Money :cents="row.incomeCents" colored /></td>
            <td class="py-2 pr-2 text-right"><Money :cents="-row.consumptionCents" colored /></td>
            <td class="py-2 pr-2 text-right"><Money :cents="row.savedCents" /></td>
            <td class="py-2 pr-2 text-right"><Money :cents="row.saldoCents" signed colored /></td>
            <td class="py-2 pr-2 text-right"><Percent :value="row.savingsRate" /></td>
            <td class="py-2 text-right text-muted">
              <template v-if="row.consumptionChange !== null">
                {{ t('accountAnalysis.flow.yoyExpenses') }}
                <Percent :value="row.consumptionChange" signed />
              </template>
              <template v-else>–</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </UCard>
</template>
