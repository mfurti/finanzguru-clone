<script setup lang="ts">
/**
 * Einnahmen-Überschuss-Rechnung of the Prognose (018 US4, FR-015): actual to date, still
 * expected and total per row, then income, expenses and surplus; savings below the surplus.
 * A projection of the next period (019 US3) has no actual column.
 */
import { type AnalysisForecast, formatDate } from '@finance/shared'

const props = withDefaults(defineProps<{ data: AnalysisForecast; projection?: boolean }>(), {
  projection: false,
})
const columns = computed(() =>
  props.projection ? (['expected', 'total'] as const) : (['actual', 'expected', 'total'] as const),
)
const { t } = useI18n()

type Row = AnalysisForecast['rows'][number]
const label = (row: Row) =>
  ['fixed', 'variable', 'saving'].includes(row.key) ? t(`forecast.rows.${row.key}`) : row.label
const sign = (row: Row) => (row.kind === 'income' ? 1 : -1)
/** Negates without producing -0 (shown as "-0,00 €"). */
const neg = (cents: number) => (cents === 0 ? 0 : -cents)
const income = computed(() => props.data.rows.filter((row) => row.kind === 'income'))
const expenses = computed(() =>
  props.data.rows.filter((row) => row.kind === 'fixed' || row.kind === 'variable'),
)
const saving = computed(() => props.data.rows.filter((row) => row.kind === 'saving'))
</script>

<template>
  <UCard data-testid="forecast-table">
    <template #header>
      <h2 class="font-semibold">{{ t('forecast.table', { period: data.label }) }}</h2>
    </template>
    <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <table class="w-full min-w-[560px] text-sm">
        <thead class="text-left text-muted">
          <tr class="border-b border-default">
            <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium" />
            <th v-if="!projection" class="py-2 pr-2 text-right font-medium">
              {{ t('forecast.actual') }}
            </th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('forecast.expected') }}</th>
            <th class="py-2 text-right font-medium">{{ t('forecast.total') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="group in [income, expenses]" :key="group === income ? 'i' : 'e'">
            <tr
              v-for="row in group"
              :key="row.key"
              class="border-b border-default"
              :data-testid="`forecast-row-${row.key}`"
            >
              <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
                {{ label(row) }}
                <span
                  v-if="row.expectedDate && row.expectedCents > 0"
                  class="ml-1 text-xs text-muted"
                >
                  {{ t('forecast.on', { date: formatDate(row.expectedDate) }) }}
                </span>
              </td>
              <td v-if="!projection" class="py-2 pr-2 text-right">
                <Money v-if="row.actualCents" :cents="neg(-sign(row) * row.actualCents)" colored />
                <span v-else class="text-muted">–</span>
              </td>
              <td class="py-2 pr-2 text-right">
                <Money v-if="row.expectedCents" :cents="sign(row) * row.expectedCents" colored />
                <span v-else class="text-muted">–</span>
              </td>
              <td class="py-2 text-right"><Money :cents="sign(row) * row.totalCents" colored /></td>
            </tr>
            <tr class="border-b border-default font-semibold">
              <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
                {{ group === income ? t('forecast.income') : t('forecast.expenses') }}
              </td>
              <template v-for="key in columns" :key="key">
                <td class="py-2 pr-2 text-right last:pr-0">
                  <Money
                    :cents="group === income ? data.incomeCents[key] : neg(data.expenseCents[key])"
                    colored
                  />
                </td>
              </template>
            </tr>
          </template>
          <tr class="font-bold" data-testid="forecast-surplus">
            <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
              {{ t('forecast.surplus') }}
            </td>
            <template v-for="key in columns" :key="key">
              <td class="py-2 pr-2 text-right last:pr-0">
                <Money :cents="data.surplusCents[key]" signed colored />
              </td>
            </template>
          </tr>
          <tr v-for="row in saving" :key="row.key" class="text-muted">
            <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
              {{ t('forecast.rows.saving') }}
            </td>
            <td v-if="!projection" class="py-2 pr-2 text-right">
              <Money :cents="neg(row.actualCents)" />
            </td>
            <td class="py-2 pr-2 text-right"><Money :cents="neg(row.expectedCents)" /></td>
            <td class="py-2 text-right"><Money :cents="neg(row.totalCents)" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="mt-3 text-xs text-muted">{{ t('forecast.savingHint') }}</p>
  </UCard>
</template>
