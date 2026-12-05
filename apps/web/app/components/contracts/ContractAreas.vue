<script setup lang="ts">
/** Monthly totals per area (018 US3 scenario 1). */
import type { ContractSummary } from '@finance/shared'

const props = defineProps<{ summary: ContractSummary }>()
const { t } = useI18n()
const max = computed(() => Math.max(1, ...props.summary.byArea.map((area) => area.monthlyCents)))
</script>

<template>
  <UCard data-testid="contracts-areas">
    <template #header>
      <h2 class="font-semibold">{{ t('contracts.byArea') }}</h2>
    </template>
    <ul class="space-y-2 text-sm">
      <li v-for="area in summary.byArea" :key="area.area" class="flex items-center gap-3">
        <span class="w-36 truncate sm:w-44">{{ t(`contracts.areas.${area.area}`) }}</span>
        <span class="h-2 flex-1 overflow-hidden rounded bg-elevated">
          <span
            class="block h-full rounded bg-primary"
            :style="{ width: `${Math.round((area.monthlyCents / max) * 100)}%` }"
          />
        </span>
        <Money :cents="area.monthlyCents" class="tabular-nums" />
      </li>
    </ul>
    <p class="mt-3 text-xs text-muted">{{ t('contracts.perMonthHint') }}</p>
  </UCard>
</template>
