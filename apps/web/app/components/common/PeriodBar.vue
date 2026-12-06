<script setup lang="ts">
/**
 * Period bar shared by the budget and the transactions switcher (017 T003): arrows, a
 * dropdown of periods, the date range, a "current period" button and Monat/Quartal/Jahr.
 * Purely presentational; the parent owns the period and reacts to the events.
 */
import type { Granularity } from '@finance/shared'

const props = withDefaults(
  defineProps<{
    label: string
    range: string
    choices: { key: string; label: string }[]
    selectedKey?: string | null
    prevDisabled?: boolean
    nextDisabled?: boolean
    currentDisabled?: boolean
    currentLabel: string
    /** Prefix of the test ids (`period` for the budget, `booking-period` for transactions). */
    testIdPrefix?: string
    /** Hides Monat/Quartal/Jahr when the parent chooses the granularity elsewhere (019). */
    hideGranularity?: boolean
  }>(),
  {
    selectedKey: null,
    prevDisabled: false,
    nextDisabled: false,
    currentDisabled: false,
    testIdPrefix: 'period',
    hideGranularity: false,
  },
)
const emit = defineEmits<{
  prev: []
  next: []
  current: []
  pick: [key: string]
}>()
const granularity = defineModel<Granularity>('granularity', { default: 'month' })
const { t } = useI18n()
const items = computed(() => [
  { label: t('budget.month'), value: 'month' },
  { label: t('budget.quarter'), value: 'quarter' },
  { label: t('budget.year'), value: 'year' },
])
const id = (name: string) => `${props.testIdPrefix}-${name}`
const pickerOpen = ref(false)
function pick(key: string): void {
  emit('pick', key)
  pickerOpen.value = false
}
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-between gap-2"
    :data-testid="testIdPrefix === 'period' ? 'period-switcher' : testIdPrefix"
  >
    <div class="flex items-center gap-1">
      <UButton
        icon="i-lucide-chevron-left"
        variant="ghost"
        color="neutral"
        :disabled="prevDisabled"
        :aria-label="t('budget.previous')"
        :data-testid="id('prev')"
        @click="emit('prev')"
      />
      <UButton
        icon="i-lucide-chevron-right"
        variant="ghost"
        color="neutral"
        :disabled="nextDisabled"
        :aria-label="t('budget.next')"
        :data-testid="id('next')"
        @click="emit('next')"
      />
      <UPopover v-model:open="pickerOpen">
        <button
          type="button"
          class="ml-1 flex items-center gap-1 rounded-md px-1 text-xl font-bold transition-colors hover:bg-elevated"
          :aria-label="t('periodPicker.pick')"
          :data-testid="id('picker')"
        >
          <span :data-testid="id('label')">{{ label }}</span>
          <UIcon name="i-lucide-chevron-down" class="size-4 text-muted" />
        </button>
        <template #content>
          <ul class="max-h-72 w-52 overflow-y-auto p-1" role="listbox" :data-testid="id('options')">
            <li v-for="choice in choices" :key="choice.key">
              <button
                type="button"
                role="option"
                class="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-elevated"
                :aria-selected="choice.key === selectedKey"
                @click="pick(choice.key)"
              >
                {{ choice.label }}
              </button>
            </li>
          </ul>
        </template>
      </UPopover>
      <span class="ml-2 hidden text-sm text-muted sm:inline" :data-testid="id('range')">{{
        range
      }}</span>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        size="sm"
        variant="soft"
        color="neutral"
        :disabled="currentDisabled"
        :label="currentLabel"
        :data-testid="id('current')"
        @click="emit('current')"
      />
      <UTabs
        v-if="!hideGranularity"
        v-model="granularity"
        :items="items"
        :content="false"
        size="sm"
        :data-testid="testIdPrefix === 'period' ? 'granularity' : id('granularity')"
      />
      <slot name="actions" />
    </div>
  </div>
</template>
