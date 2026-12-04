<script setup lang="ts">
/** Analyse › Überblick (018 US1): key figures, balance history and split by account. */
import type { AnalysisOverview } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.overview') })
const { bankAccounts, apiQuery } = useAnalysisQuery()
const { data } = await useApi<AnalysisOverview>('/api/account-analysis/overview', {
  query: apiQuery,
})
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('nav.analysis') }}</h1>
    <EmptyState
      v-if="bankAccounts.length === 0"
      icon="i-lucide-landmark"
      :title="t('accountAnalysis.empty.title')"
      :description="t('accountAnalysis.empty.description')"
      :action-label="t('accountAnalysis.empty.action')"
      action-to="/settings/accounts"
      data-testid="analysis-empty"
    />
    <template v-else>
      <AnalysisToolbar />
      <template v-if="data">
        <AnalysisKpis :data="data" />
        <div class="grid gap-4 lg:grid-cols-3">
          <AccountBalanceChart :data="data" class="lg:col-span-2" />
          <AccountSplitCard :data="data" />
        </div>
      </template>
    </template>
  </section>
</template>
