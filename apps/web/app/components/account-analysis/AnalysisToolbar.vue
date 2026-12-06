<script setup lang="ts">
/**
 * Range buttons of the Analyse tab (018 FR-003) and the period mode (019 R2): "Zeitraum"
 * switches to the current month and shows the shared period bar (017) – Monat/Quartal/Jahr,
 * arrows, "Aktueller …" and the periods of the last five years. A range button leaves the
 * period mode. The account filter is the global one at the bottom, limited to bank accounts.
 */
import { ANALYSIS_RANGES } from '@finance/shared'

const { t } = useI18n()
const { range } = useAnalysisQuery()
const period = useAnalysisPeriod()
const { kind, granularity, bounds, isCurrent, nextDisabled } = period

const date = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`
const short = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`

const label = computed(() =>
  kind.value === 'custom' ? t('periodPicker.custom') : (bounds.value?.label ?? ''),
)
/** "01.11. – 30.11.2026"; across two years the start keeps its year. */
const rangeText = computed(() => {
  const from = period.from.value
  const to = period.to.value
  if (!from || !to) return ''
  const start = from.slice(0, 4) === to.slice(0, 4) ? short(from) : date(from)
  return t('periodPicker.range', { from: start, to: date(to) })
})
const choices = computed(() =>
  period.choices.value.map((choice) => ({
    key: `${choice.from}|${choice.to}`,
    label: choice.label,
  })),
)
const selectedKey = computed(() =>
  bounds.value ? `${bounds.value.from}|${bounds.value.to}` : null,
)
function pick(key: string): void {
  const [from = '', to = ''] = key.split('|')
  void period.pick(from, to)
}
const currentLabel = computed(() =>
  granularity.value === 'month'
    ? t('periodPicker.current')
    : granularity.value === 'quarter'
      ? t('periodPicker.currentQuarter')
      : t('periodPicker.currentYear'),
)
</script>

<template>
  <div class="space-y-3">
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
        :aria-selected="kind === 'range' && range === value"
        :color="kind === 'range' && range === value ? 'primary' : 'neutral'"
        :variant="kind === 'range' && range === value ? 'soft' : 'ghost'"
        :label="t(`accountAnalysis.range.${value}`)"
        :data-testid="`analysis-range-${value}`"
        @click="period.toRange(value)"
      />
      <UButton
        size="sm"
        role="tab"
        icon="i-lucide-calendar"
        :aria-selected="kind !== 'range'"
        :color="kind !== 'range' ? 'primary' : 'neutral'"
        :variant="kind !== 'range' ? 'soft' : 'ghost'"
        :label="t('accountAnalysis.period.mode')"
        data-testid="analysis-period-mode"
        @click="kind === 'range' && period.enter('month')"
      />
    </div>
    <PeriodBar
      v-if="kind !== 'range'"
      v-model:granularity="granularity"
      test-id-prefix="analysis-period"
      :label="label"
      :range="rangeText"
      :choices="choices"
      :selected-key="selectedKey"
      :next-disabled="nextDisabled"
      :current-disabled="isCurrent"
      :current-label="currentLabel"
      @prev="period.previous()"
      @next="period.next()"
      @current="period.current()"
      @pick="pick"
    />
  </div>
</template>
