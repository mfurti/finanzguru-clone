<script setup lang="ts">
/** Contracts suggested from recurring bookings (018 US3 scenario 5). */
import { type ContractSuggestion, formatDate } from '@finance/shared'

defineProps<{ suggestions: ContractSuggestion[] }>()
const emit = defineEmits<{ accept: [suggestion: ContractSuggestion]; dismiss: [key: string] }>()
const { t } = useI18n()
</script>

<template>
  <UCard data-testid="contract-suggestions">
    <p v-if="suggestions.length === 0" class="py-4 text-center text-sm text-muted">
      {{ t('contracts.suggestions.empty') }}
    </p>
    <ul class="divide-y divide-default">
      <li
        v-for="item in suggestions"
        :key="item.key"
        class="flex flex-wrap items-center gap-3 py-2"
        :data-testid="`suggestion-row-${item.key}`"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate font-medium">{{ item.counterparty }}</p>
          <p class="text-xs text-muted">
            {{ t(`insurance.intervals.${item.interval}`) }} ·
            <Money
              :cents="item.direction === 'out' ? -item.amountCents : item.amountCents"
              colored
            />
            ·
            {{
              t('contracts.suggestions.count', { n: item.count, date: formatDate(item.firstDate) })
            }}
          </p>
        </div>
        <UButton
          size="sm"
          :label="t('contracts.suggestions.accept')"
          data-testid="suggestion-accept"
          @click="emit('accept', item)"
        />
        <UButton
          size="sm"
          variant="ghost"
          color="neutral"
          :label="t('contracts.suggestions.dismiss')"
          data-testid="suggestion-dismiss"
          @click="emit('dismiss', item.key)"
        />
      </li>
    </ul>
    <p class="mt-3 text-xs text-muted">{{ t('contracts.suggestions.rule') }}</p>
  </UCard>
</template>
