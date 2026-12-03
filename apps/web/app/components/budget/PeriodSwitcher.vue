<script setup lang="ts">
/**
 * Budget period picker (003 US3, FR-018): arrows, "Aktueller Monat" (disabled
 * while active), a dropdown to pick a month, quarter or year of the last five
 * years, the date range of the period, and Monat/Quartal/Jahr. The bar itself is
 * the shared `PeriodBar` (017).
 */
import { periodBounds } from '@finance/shared'

defineProps<{ label: string }>()
const { t } = useI18n()
const { granularity, anchor, isCurrent, previous, next, reset, setAnchor } = useBudgetPeriod()
const { settings } = useSettings()

const pad = (n: number) => String(n).padStart(2, '0')
/** First and last day of the selected period; a budget month may start on day 2–28 (014). */
const range = computed(() => {
  const { from, to } = periodBounds(
    granularity.value,
    anchor.value,
    settings.value.budgetMonthStart,
  )
  const short = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.`
  return t('periodPicker.range', { from: short(from), to: short(to) })
})

/** Choices for the dropdown, newest first (5 years back). */
const choices = computed(() => {
  const now = new Date()
  const thisYear = now.getUTCFullYear()
  const result: { label: string; key: string }[] = []
  const monthName = (m: number) =>
    new Intl.DateTimeFormat('de-DE', { month: 'long', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2000, m, 1)),
    )
  for (let year = thisYear; year > thisYear - 5; year--) {
    if (granularity.value === 'year') {
      result.push({ label: String(year), key: `${year}-01-01` })
      continue
    }
    const lastMonth = year === thisYear ? now.getUTCMonth() : 11
    if (granularity.value === 'quarter') {
      for (let q = Math.floor(lastMonth / 3); q >= 0; q--) {
        result.push({ label: `Q${q + 1} ${year}`, key: `${year}-${pad(q * 3 + 1)}-01` })
      }
    } else {
      for (let m = lastMonth; m >= 0; m--) {
        result.push({ label: `${monthName(m)} ${year}`, key: `${year}-${pad(m + 1)}-01` })
      }
    }
  }
  return result
})
const selectedKey = computed(
  () => choices.value.find((c) => c.key.slice(0, 7) === anchor.value.slice(0, 7))?.key ?? null,
)
const currentLabel = computed(() =>
  granularity.value === 'month' ? t('periodPicker.current') : t('budget.current'),
)
</script>

<template>
  <PeriodBar
    v-model:granularity="granularity"
    :label="label"
    :range="range"
    :choices="choices"
    :selected-key="selectedKey"
    :next-disabled="isCurrent"
    :current-disabled="isCurrent"
    :current-label="currentLabel"
    @prev="previous"
    @next="next"
    @current="reset"
    @pick="setAnchor"
  >
    <template #actions><slot name="actions" /></template>
  </PeriodBar>
</template>
