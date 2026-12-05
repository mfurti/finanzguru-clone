<script setup lang="ts">
/** Analyse › Gegenparteien (018 US6): who gets and who sends the money; a row opens its bookings. */
import type { AnalysisCounterparties } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.counterparties') })
const { apiQuery, accountsParam } = useAnalysisQuery()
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
    <div v-if="data" class="grid gap-4 lg:grid-cols-2">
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
