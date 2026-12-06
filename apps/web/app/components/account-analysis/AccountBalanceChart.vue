<script setup lang="ts">
/**
 * Balance history of the selected bank accounts (018 US1, FR-006): one line per account
 * and the total; the crosshair shows the date and every value.
 */
import { VisAxis, VisCrosshair, VisLine, VisTooltip, VisXYContainer } from '@unovis/vue'
import { formatDate, type AnalysisOverview } from '@finance/shared'
import { formatEur, formatEurCompact } from '~/utils/privacy'
import { accountColor } from './analysis-colors'

const props = defineProps<{ data: AnalysisOverview }>()
const { t } = useI18n()

type Point = AnalysisOverview['history'][number] & { index: number }
const points = computed<Point[]>(() =>
  props.data.history.map((point, index) => ({ ...point, index })),
)
const x = (point: Point) => point.index
/** Total first (drawn on top last), then one accessor per account. */
const series = computed(() => [
  ...props.data.accounts.map((acc, index) => ({
    key: acc.id,
    name: acc.name,
    color: accountColor(index),
    width: 2,
    y: (point: Point) => (point.byAccount[acc.id] ?? 0) / 100,
  })),
  {
    key: 'total',
    name: t('accountAnalysis.chart.total'),
    color: 'var(--ui-primary)',
    width: 3,
    y: (point: Point) => point.totalCents / 100,
  },
])
const ys = computed(() => series.value.map((line) => line.y))
const colors = computed(() => series.value.map((line) => line.color))

/** Up to about a quarter the axis shows days, longer histories months (019: one period). */
const short = computed(() => {
  const first = points.value[0]?.date
  const last = points.value.at(-1)?.date
  if (!first || !last) return false
  return Date.parse(last) - Date.parse(first) <= 100 * 86_400_000
})
const tickDate = (index: number) => {
  const point = points.value[Math.round(index)]
  if (!point) return ''
  return new Intl.DateTimeFormat(
    'de-DE',
    short.value
      ? { day: '2-digit', month: '2-digit', timeZone: 'UTC' }
      : { month: 'short', year: 'numeric', timeZone: 'UTC' },
  ).format(new Date(`${point.date}T00:00:00Z`))
}
/** Tooltip text: date, then each line with its value (amounts follow the privacy mode). */
const tooltip = (point: Point) => {
  const rows = series.value
    .map((line) => {
      const cents = line.key === 'total' ? point.totalCents : (point.byAccount[line.key] ?? 0)
      return `<div><span style="color:${line.color}">●</span> ${line.name}: <b>${formatEur(cents)}</b></div>`
    })
    .join('')
  return `<div class="text-xs"><div>${formatDate(point.date)}</div>${rows}</div>`
}
</script>

<template>
  <UCard data-testid="balance-chart">
    <template #header>
      <h2 class="font-semibold">{{ t('accountAnalysis.chart.balance') }}</h2>
    </template>
    <ClientOnly>
      <VisXYContainer v-chart-touch :data="points" :height="260" class="analysis-chart">
        <VisLine :x="x" :y="ys" :color="colors" :line-width="2" />
        <VisAxis type="x" :tick-format="tickDate" :num-ticks="4" :grid-line="false" />
        <VisAxis
          type="y"
          :tick-format="(value: number) => formatEurCompact(value * 100)"
          :num-ticks="4"
        />
        <VisCrosshair :duration="0" :template="tooltip" color="var(--ui-primary)" />
        <VisTooltip />
      </VisXYContainer>
      <template #fallback><USkeleton class="h-[260px] w-full" /></template>
    </ClientOnly>
    <div
      class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"
      data-testid="balance-legend"
    >
      <span v-for="line in series" :key="line.key" class="flex items-center gap-1.5">
        <span class="inline-block size-2.5 rounded-sm" :style="{ background: line.color }" />
        {{ line.name }}
      </span>
    </div>
  </UCard>
</template>

<style scoped>
.analysis-chart {
  --vis-axis-tick-label-color: var(--ui-text-muted);
  --vis-axis-grid-color: var(--ui-border);
  --vis-tooltip-background-color: var(--ui-bg-elevated);
  --vis-tooltip-border-color: var(--ui-border);
  --vis-tooltip-text-color: var(--ui-text);
}
</style>
