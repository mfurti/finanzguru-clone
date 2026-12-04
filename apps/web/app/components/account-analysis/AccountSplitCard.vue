<script setup lang="ts">
/** Today's balance split by bank account (018 US1); a click sets the account filter. */
import type { AnalysisOverview } from '@finance/shared'
import { accountColor } from './analysis-colors'

const props = defineProps<{ data: AnalysisOverview }>()
const { t } = useI18n()
const { setSelected } = useAccountFilter()

const rows = computed(() => {
  const positive = props.data.accounts.reduce((sum, acc) => sum + Math.max(acc.balanceCents, 0), 0)
  return props.data.accounts.map((acc, index) => ({
    ...acc,
    color: accountColor(index),
    share: positive > 0 ? Math.max(acc.balanceCents, 0) / positive : 0,
  }))
})
</script>

<template>
  <UCard data-testid="account-split">
    <template #header>
      <h2 class="font-semibold">{{ t('accountAnalysis.split.title') }}</h2>
    </template>
    <ul class="space-y-1">
      <li v-for="row in rows" :key="row.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-elevated"
          :data-testid="`account-split-${row.id}`"
          @click="setSelected([row.id])"
        >
          <span class="w-28 truncate sm:w-36">{{ row.name }}</span>
          <span class="h-2 flex-1 overflow-hidden rounded bg-elevated">
            <span
              class="block h-full rounded"
              :style="{ width: `${Math.round(row.share * 100)}%`, background: row.color }"
            />
          </span>
          <Money :cents="row.balanceCents" class="tabular-nums" />
        </button>
      </li>
    </ul>
    <p class="mt-3 text-xs text-muted">{{ t('accountAnalysis.split.hint') }}</p>
  </UCard>
</template>
