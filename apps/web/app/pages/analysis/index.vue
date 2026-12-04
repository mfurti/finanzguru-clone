<script setup lang="ts">
/** Analyse › Überblick (018 US1). */
const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.overview') })
const { bankAccounts } = useAnalysisQuery()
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
    </template>
  </section>
</template>
