<script setup lang="ts">
/**
 * Range buttons of the Analyse tab (018 FR-003); the account filter is the global one at
 * the bottom, limited to bank accounts on these pages.
 */
import { ANALYSIS_RANGES } from '@finance/shared'

const { t } = useI18n()
const { range } = useAnalysisQuery()
</script>

<template>
  <div
    class="flex gap-1 overflow-x-auto [scrollbar-width:none]"
    role="tablist"
    :aria-label="t('accountAnalysis.range.label')"
    data-testid="analysis-range"
  >
    <UButton
      v-for="value in ANALYSIS_RANGES"
      :key="value"
      size="sm"
      role="tab"
      :aria-selected="range === value"
      :color="range === value ? 'primary' : 'neutral'"
      :variant="range === value ? 'soft' : 'ghost'"
      :label="t(`accountAnalysis.range.${value}`)"
      :data-testid="`analysis-range-${value}`"
      @click="range = value"
    />
  </div>
</template>
