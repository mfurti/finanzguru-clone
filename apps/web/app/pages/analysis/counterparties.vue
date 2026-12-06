<script setup lang="ts">
/**
 * Analyse › Gegenparteien (018 US6): who gets and who sends the money; a row opens its
 * bookings. With a selected period (019 US1) only its bookings count and the drill-down
 * carries the period.
 */
import type { AnalysisCounterparties } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.counterparties') })
const { apiQuery, accountsParam, period } = useAnalysisQuery()
const { data } = await useApi<AnalysisCounterparties>('/api/account-analysis/counterparties', {
  query: apiQuery,
})

function open(row: AnalysisCounterparties['payees'][number]): void {
  if (!data.value) return
  void navigateTo({
    path: '/transactions',
    query: {
      from: data.value.from,
      to: data.value.to,
      q: row.name,
      ...(accountsParam.value ? { accounts: accountsParam.value } : {}),
    },
  })
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.counterparties') }}</h1>
    <AnalysisToolbar />
    <EmptyState
      v-if="data && period && data.payees.length === 0 && data.payers.length === 0"
      icon="i-lucide-calendar-x"
      :title="t('accountAnalysis.period.emptyTitle')"
      :description="t('accountAnalysis.period.emptyDescription')"
      data-testid="analysis-period-empty"
    />
    <div v-else-if="data" class="grid gap-4 lg:grid-cols-2">
      <CounterpartyList
        :title="t('counterparties.payees')"
        :rows="data.payees"
        :sign="-1"
        testid="payees"
        @select="open"
      />
      <CounterpartyList
        :title="t('counterparties.payers')"
        :rows="data.payers"
        :sign="1"
        testid="payers"
        @select="open"
      />
    </div>
    <p class="text-xs text-muted">{{ t('counterparties.hint') }}</p>
  </section>
</template>
