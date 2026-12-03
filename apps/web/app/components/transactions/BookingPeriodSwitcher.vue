<script setup lang="ts">
/**
 * Period switcher above the bookings list in Übersicht › Transaktionen (017 US1): the
 * budget's bar plus "Alle". It only shows and sets the booking filter's `from`/`to`
 * (`useBookingPeriod`), so a custom range from the filter panel shows as "Eigener Zeitraum".
 */
import { periodChoices } from '@finance/shared'

const { t } = useI18n()
const period = useBookingPeriod()
const { kind, granularity, bounds, isCurrent, nextDisabled } = period

const date = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`
const short = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`

const label = computed(() => {
  if (kind.value === 'all') return t('periodPicker.allBookings')
  if (kind.value === 'custom') return t('periodPicker.custom')
  return bounds.value?.label ?? ''
})

/**
 * "01.11. – 30.11.2026"; a range across two years keeps the start year ("25.12.2026 –
 * 24.03.2027"); an open custom range reads "ab …" or "bis …".
 */
const range = computed(() => {
  const from = period.from.value
  const to = period.to.value
  if (!from && !to) return ''
  if (!to) return t('periodPicker.since', { date: date(from) })
  if (!from) return t('periodPicker.until', { date: date(to) })
  const start = from.slice(0, 4) === to.slice(0, 4) ? short(from) : date(from)
  return t('periodPicker.range', { from: start, to: date(to) })
})

const choices = computed(() =>
  periodChoices(granularity.value, new Date().toISOString().slice(0, 10), period.startDay()).map(
    (choice) => ({ key: `${choice.from}|${choice.to}`, label: choice.label }),
  ),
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
  <PeriodBar
    v-model:granularity="granularity"
    test-id-prefix="booking-period"
    :label="label"
    :range="range"
    :choices="choices"
    :selected-key="selectedKey"
    :next-disabled="nextDisabled"
    :current-disabled="isCurrent"
    :current-label="currentLabel"
    @prev="period.previous()"
    @next="period.next()"
    @current="period.current()"
    @pick="pick"
  >
    <template #actions>
      <UButton
        size="sm"
        variant="soft"
        color="neutral"
        :disabled="kind === 'all'"
        :label="t('periodPicker.all')"
        data-testid="booking-period-all"
        @click="period.all()"
      />
    </template>
  </PeriodBar>
</template>
