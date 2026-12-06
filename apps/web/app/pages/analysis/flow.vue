<script setup lang="ts">
/**
 * Analyse › Geldfluss (018 US2): months of the range. A bar, a row or the period bar selects a
 * month (019 US2): it is highlighted and its figures shown in a card with the link to its
 * bookings; a month older than the range widens the chart.
 */
import type { AnalysisFlow, FlowMonth } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.flow') })
const { apiQuery, accountsParam, period, setPeriod } = useAnalysisQuery()
const { bounds } = useAnalysisPeriod()
const { data } = await useApi<AnalysisFlow>('/api/account-analysis/flow', { query: apiQuery })

/** Months inside the selected period. */
const selectedMonths = computed(() => {
  const value = period.value
  if (!value || !data.value) return []
  return data.value.months.filter((month) => month.from >= value.from && month.to <= value.to)
})
const selected = computed(() => selectedMonths.value.map((month) => month.from))
const cardLabel = computed(
  () =>
    bounds.value?.label ??
    (selectedMonths.value.length === 1 ? selectedMonths.value[0]!.label : t('periodPicker.custom')),
)

function select(month: FlowMonth): void {
  void setPeriod({ from: month.from, to: month.to })
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.flow') }}</h1>
    <AnalysisToolbar />
    <template v-if="data">
      <FlowChart :months="data.months" :selected="selected" @select="select" />
      <FlowMonthCard
        v-if="period && selectedMonths.length > 0"
        :label="cardLabel"
        :from="period.from"
        :to="period.to"
        :months="selectedMonths"
        :accounts="accountsParam"
      />
      <FlowTable :months="data.months" :selected="selected" @select="select" />
    </template>
  </section>
</template>
