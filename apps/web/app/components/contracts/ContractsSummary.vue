<script setup lang="ts">
/** Totals of the active contracts incl. insurance (018 US3 scenario 1). */
import type { ContractSummary } from '@finance/shared'

defineProps<{ summary: ContractSummary }>()
const { t } = useI18n()
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-3" data-testid="contracts-summary">
    <UCard>
      <p class="text-sm text-muted">{{ t('contracts.summary.monthly') }}</p>
      <p class="text-xl font-bold"><Money :cents="summary.monthlyCents" /></p>
      <p class="text-xs text-muted">
        {{ t('contracts.summary.yearly') }} <Money :cents="summary.yearlyCents" />
      </p>
    </UCard>
    <UCard>
      <p class="text-sm text-muted">{{ t('contracts.summary.incomeShare') }}</p>
      <p class="text-xl font-bold"><Percent :value="summary.incomeShare" /></p>
    </UCard>
    <UCard>
      <p class="text-sm text-muted">{{ t('contracts.summary.cancellableSoon') }}</p>
      <p class="text-xl font-bold">{{ summary.cancellableSoon }}</p>
    </UCard>
  </div>
</template>
