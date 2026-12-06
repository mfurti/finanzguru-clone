<script setup lang="ts">
/**
 * Balance course of the Prognose (018 US4, FR-017): actual line up to today, expected course
 * dashed with its range as a band, and the lowest expected point. For a past period (019
 * US3) `compare` adds the actual course of the whole period next to the then expected one.
 */
import {
  VisArea,
  VisAxis,
  VisCrosshair,
  VisLine,
  VisScatter,
  VisTooltip,
  VisXYContainer,
} from '@unovis/vue'
import { type AnalysisForecast, formatDate } from '@finance/shared'
import { formatEur, formatEurCompact } from '~/utils/privacy'

const props = defineProps<{
  data: AnalysisForecast
  compare?: { date: string; balanceCents: number }[]
}>()
const { t } = useI18n()

type Point = AnalysisForecast['course'][number] & { index: number }
const points = computed<Point[]>(() =>
  props.data.course.map((point, index) => ({ ...point, index })),
)
const todayIndex = computed(() =>
  points.value.findIndex((point) => point.date === props.data.today),
)
const x = (point: Point) => point.index
const actual = (point: Point) => (point.actual ? point.balanceCents / 100 : undefined)
const expected = (point: Point) =>
  point.index >= todayIndex.value ? point.balanceCents / 100 : undefined
const band = [
  (point: Point) => (point.index >= todayIndex.value ? point.lowCents / 100 : undefined),
  (point: Point) =>
    point.index >= todayIndex.value ? (point.highCents - point.lowCents) / 100 : undefined,
]
/** Only the lowest expected point gets a dot (the scatter uses the container's data). */
const lowestY = computed(
  () => (point: Point) =>
    point.date === props.data.lowest.date && !point.actual ? point.balanceCents / 100 : undefined,
)
const compared = computed(
  () => new Map((props.compare ?? []).map((point) => [point.date, point.balanceCents])),
)
const compareY = (point: Point) => {
  const cents = compared.value.get(point.date)
  return cents === undefined ? undefined : cents / 100
}
const tick = (index: number) => {
  const point = points.value[Math.round(index)]
  return point ? formatDate(point.date).slice(0, 6) : ''
}
const tooltip = (point: Point) =>
  `<div class="text-xs"><div>${formatDate(point.date)}</div><b>${formatEur(point.balanceCents)}</b>` +
  (point.actual
    ? ''
    : `<div>${t('forecast.range')}: ${formatEur(point.lowCents)} – ${formatEur(point.highCents)}</div>`) +
  '</div>'
</script>

<template>
  <UCard data-testid="forecast-chart">
    <template #header>
      <h2 class="font-semibold">{{ t('forecast.chart') }}</h2>
    </template>
    <ClientOnly>
      <VisXYContainer v-chart-touch :data="points" :height="240" class="forecast-chart">
        <VisArea :x="x" :y="band" :color="['transparent', 'var(--ui-primary)']" :opacity="0.15" />
        <VisLine :x="x" :y="actual" color="var(--ui-primary)" :line-width="3" />
        <VisLine
          :x="x"
          :y="expected"
          color="var(--ui-primary)"
          :line-width="2"
          :line-dash-array="[6, 5]"
        />
        <VisLine
          v-if="compare"
          :x="x"
          :y="compareY"
          color="var(--color-emerald-500)"
          :line-width="3"
        />
        <VisScatter :x="x" :y="lowestY" color="var(--color-rose-500)" :size="10" />
        <VisAxis type="x" :tick-format="tick" :num-ticks="5" :grid-line="false" />
        <VisAxis
          type="y"
          :tick-format="(v: number) => formatEurCompact(Math.round(v * 100))"
          :num-ticks="4"
        />
        <VisCrosshair :duration="0" :template="tooltip" color="var(--ui-primary)" />
        <VisTooltip />
      </VisXYContainer>
      <template #fallback><USkeleton class="h-[240px] w-full" /></template>
    </ClientOnly>
    <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span v-if="compare" class="text-emerald-500" data-testid="forecast-chart-compare">
        ━ {{ t('forecast.review.actualCourse') }}
      </span>
      <span>━ {{ t('forecast.legend.actual') }}</span>
      <span>┅ {{ t('forecast.legend.expected') }}</span>
      <span class="flex items-center gap-1">
        <span class="inline-block size-2.5 rounded-full bg-rose-500" />
        {{ t('forecast.legend.lowest') }}
      </span>
    </div>
  </UCard>
</template>

<style scoped>
.forecast-chart {
  --vis-axis-tick-label-color: var(--ui-text-muted);
  --vis-axis-grid-color: var(--ui-border);
  --vis-tooltip-background-color: var(--ui-bg-elevated);
  --vis-tooltip-border-color: var(--ui-border);
  --vis-tooltip-text-color: var(--ui-text);
}
</style>
