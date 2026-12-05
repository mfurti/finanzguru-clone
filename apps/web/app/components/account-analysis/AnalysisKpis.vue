<script setup lang="ts">
/** Key figures of Analyse › Überblick (018 US1, FR-005). */
import type { AnalysisOverview } from '@finance/shared'

const props = defineProps<{ data: AnalysisOverview }>()
const { t } = useI18n()

const reserve = computed(() =>
  props.data.reserveMonths === null
    ? '–'
    : t('accountAnalysis.kpi.months', {
        n: Number(props.data.reserveMonths).toLocaleString('de-DE', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      }),
)
</script>

<template>
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="analysis-kpis">
    <UCard data-testid="kpi-total">
      <p class="text-sm text-muted">{{ t('accountAnalysis.kpi.total') }}</p>
      <p class="text-xl font-bold"><Money :cents="data.totalCents" /></p>
    </UCard>
    <UCard data-testid="kpi-change">
      <p class="text-sm text-muted">{{ t('accountAnalysis.kpi.change') }}</p>
      <p class="text-xl font-bold"><Money :cents="data.changeCents" signed colored /></p>
    </UCard>
    <UCard data-testid="kpi-income">
      <p class="text-sm text-muted">{{ t('accountAnalysis.kpi.income') }}</p>
      <p class="text-xl font-bold text-success"><Money :cents="data.avgIncomeCents" /></p>
    </UCard>
    <UCard data-testid="kpi-consumption">
      <p class="text-sm text-muted">{{ t('accountAnalysis.kpi.consumption') }}</p>
      <p class="text-xl font-bold text-error"><Money :cents="data.avgConsumptionCents" /></p>
    </UCard>
    <UCard data-testid="kpi-savings-rate">
      <p class="flex items-center gap-1 text-sm text-muted">
        {{ t('accountAnalysis.kpi.savingsRate') }}
        <InfoTooltip :text="t('accountAnalysis.kpi.savingsRateInfo')" />
      </p>
      <p class="text-xl font-bold"><Percent :value="data.savingsRate" /></p>
    </UCard>
    <UCard data-testid="kpi-reserve">
      <p class="flex items-center gap-1 text-sm text-muted">
        {{ t('accountAnalysis.kpi.reserve') }}
        <InfoTooltip :text="t('accountAnalysis.kpi.reserveInfo')" />
      </p>
      <p class="text-xl font-bold">{{ reserve }}</p>
    </UCard>
    <UCard class="col-span-2" data-testid="kpi-month-end">
      <p class="text-sm text-muted">{{ t('accountAnalysis.kpi.monthEnd') }}</p>
      <p class="text-xl font-bold">
        <Money v-if="data.expectedMonthEndCents !== null" :cents="data.expectedMonthEndCents" />
        <span v-else>–</span>
      </p>
    </UCard>
  </div>
</template>
