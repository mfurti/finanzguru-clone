<script setup lang="ts">
/**
 * Income and expenses per month with the saldo as a line (018 US2, FR-007). A click on a
 * month selects it; with a selection the other months are dimmed (019 US2).
 */
import { GroupedBar } from '@unovis/ts'
import {
  VisAxis,
  VisCrosshair,
  VisGroupedBar,
  VisLine,
  VisTooltip,
  VisXYContainer,
} from '@unovis/vue'
import type { FlowMonth } from '@finance/shared'
import { formatEur, formatEurCompact, formatPct } from '~/utils/privacy'

const props = withDefaults(defineProps<{ months: FlowMonth[]; selected?: string[] }>(), {
  selected: () => [],
})
const emit = defineEmits<{ select: [month: FlowMonth] }>()
const { t } = useI18n()

type Row = FlowMonth & { index: number }
const data = computed<Row[]>(() => props.months.map((month, index) => ({ ...month, index })))
const x = (row: Row) => row.index
const bars = [(row: Row) => row.incomeCents / 100, (row: Row) => row.consumptionCents / 100]
const saldo = (row: Row) => row.saldoCents / 100
const COLORS = ['var(--color-emerald-500)', 'var(--color-rose-500)']
const color = (row: Row, series: number) =>
  props.selected.length === 0 || props.selected.includes(row.from)
    ? COLORS[series]
    : `color-mix(in srgb, ${COLORS[series]} 30%, transparent)`
const barEvents = {
  [GroupedBar.selectors.bar]: { click: (row: Row) => emit('select', row) },
}

const axis = computed(() => monthAxis(props.months))
const tick = (index: number) => axis.value.labels[Math.round(index)] ?? ''
const tooltip = (row: Row) =>
  `<div class="text-xs"><div class="font-medium">${row.label}</div>` +
  `<div>${t('accountAnalysis.flow.income')}: ${formatEur(row.incomeCents)}</div>` +
  `<div>${t('accountAnalysis.flow.consumption')}: ${formatEur(-row.consumptionCents)}</div>` +
  `<div>${t('accountAnalysis.flow.saved')}: ${formatEur(row.savedCents)}</div>` +
  `<div>${t('accountAnalysis.flow.saldo')}: <b>${formatEur(row.saldoCents)}</b></div>` +
  (row.savingsRate === null
    ? ''
    : `<div>${t('accountAnalysis.kpi.savingsRate')}: ${formatPct(Number(row.savingsRate))}</div>`) +
  '</div>'
</script>

<template>
  <UCard data-testid="flow-chart">
    <template #header>
      <h2 class="font-semibold">{{ t('accountAnalysis.flow.chart') }}</h2>
    </template>
    <ClientOnly>
      <VisXYContainer v-chart-touch :data="data" :height="240" class="flow-chart">
        <VisGroupedBar
          :x="x"
          :y="bars"
          :color="color"
          :rounded-corners="3"
          :group-padding="0.3"
          :bar-padding="0.1"
          :group-max-width="28"
          :events="barEvents"
        />
        <VisLine :x="x" :y="saldo" color="var(--ui-primary)" :line-width="2" />
        <VisAxis
          type="x"
          :tick-format="tick"
          :tick-values="data.map((row) => row.index)"
          :grid-line="false"
          tick-text-fit-mode="wrap"
          :tick-text-width="30"
          tick-text-separator=" "
        />
        <VisAxis
          type="y"
          :tick-format="(v: number) => formatEurCompact(Math.round(v * 100))"
          :num-ticks="4"
        />
        <VisCrosshair :duration="0" :template="tooltip" color="transparent" />
        <VisTooltip />
      </VisXYContainer>
      <template #fallback><USkeleton class="h-[240px] w-full" /></template>
    </ClientOnly>
    <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span class="flex items-center gap-1.5">
        <span class="inline-block size-2.5 rounded-sm bg-emerald-500" />
        {{ t('accountAnalysis.flow.income') }}
      </span>
      <span class="flex items-center gap-1.5">
        <span class="inline-block size-2.5 rounded-sm bg-rose-500" />
        {{ t('accountAnalysis.flow.consumption') }}
      </span>
      <span class="flex items-center gap-1.5">
        <span class="inline-block size-2.5 rounded-sm bg-primary" />
        {{ t('accountAnalysis.flow.saldo') }}
      </span>
    </div>
  </UCard>
</template>

<style scoped>
.flow-chart {
  --vis-axis-tick-label-color: var(--ui-text-muted);
  --vis-axis-grid-color: var(--ui-border);
  --vis-tooltip-background-color: var(--ui-bg-elevated);
  --vis-tooltip-border-color: var(--ui-border);
  --vis-tooltip-text-color: var(--ui-text);
  cursor: pointer;
}
</style>
