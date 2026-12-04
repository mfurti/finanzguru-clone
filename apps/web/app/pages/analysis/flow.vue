<script setup lang="ts">
/** Analyse › Geldfluss (018 US2): months of the range; a month opens its bookings. */
import type { AnalysisFlow, FlowMonth } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.flow') })
const { apiQuery, accountsParam } = useAnalysisQuery()
const { data } = await useApi<AnalysisFlow>('/api/account-analysis/flow', { query: apiQuery })

function open(month: FlowMonth): void {
  void navigateTo({
    path: '/transactions',
    query: {
      from: month.from,
      to: month.to,
      ...(accountsParam.value ? { accounts: accountsParam.value } : {}),
    },
  })
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.flow') }}</h1>
    <AnalysisToolbar />
    <template v-if="data">
      <FlowChart :months="data.months" @select="open" />
      <FlowTable :months="data.months" @select="open" />
    </template>
  </section>
</template>
