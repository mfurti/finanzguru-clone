<script setup lang="ts">
/** Payees or payers with count, average and sum; first 10, then "mehr anzeigen" (018 US6). */
import type { AnalysisCounterparties } from '@finance/shared'

type Row = AnalysisCounterparties['payees'][number]
const props = defineProps<{ title: string; rows: Row[]; sign: 1 | -1; testid: string }>()
const emit = defineEmits<{ select: [row: Row] }>()
const { t } = useI18n()
const expanded = ref(false)
const shown = computed(() => (expanded.value ? props.rows : props.rows.slice(0, 10)))
</script>

<template>
  <UCard :data-testid="testid">
    <template #header>
      <h2 class="font-semibold">{{ title }}</h2>
    </template>
    <p v-if="rows.length === 0" class="text-sm text-muted">{{ t('counterparties.empty') }}</p>
    <div v-else class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
      <table class="w-full min-w-[420px] text-sm">
        <thead class="text-left text-muted">
          <tr class="border-b border-default">
            <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium">
              {{ t('counterparties.name') }}
            </th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('counterparties.count') }}</th>
            <th class="py-2 pr-2 text-right font-medium">{{ t('counterparties.average') }}</th>
            <th class="py-2 text-right font-medium">{{ t('counterparties.sum') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in shown"
            :key="row.key"
            class="cursor-pointer border-b border-default last:border-0 hover:bg-(--app-card-hover)"
            :data-testid="`party-row-${row.key}`"
            @click="emit('select', row)"
          >
            <td class="sticky left-0 z-10 bg-(--app-card) max-w-48 truncate py-2 pr-2">
              {{ row.name }}
            </td>
            <td class="py-2 pr-2 text-right">{{ row.count }}</td>
            <td class="py-2 pr-2 text-right"><Money :cents="sign * row.averageCents" /></td>
            <td class="py-2 text-right"><Money :cents="sign * row.sumCents" colored /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <UButton
      v-if="rows.length > 10"
      variant="ghost"
      color="neutral"
      size="sm"
      class="mt-2"
      :label="
        expanded ? t('counterparties.less') : t('counterparties.more', { n: rows.length - 10 })
      "
      data-testid="parties-more"
      @click="expanded = !expanded"
    />
  </UCard>
</template>
