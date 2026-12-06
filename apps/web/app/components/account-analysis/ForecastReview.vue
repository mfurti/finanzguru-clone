<script setup lang="ts">
/**
 * Prognose of a past period (019 US3, R4): the actual result next to what the forecast
 * expected on day 5 – per row with the difference, the end balance against the then expected
 * range and the balance course. A year lists the comparison month by month. Without bookings
 * before day 5 only the result is shown.
 */
import { type AnalysisForecast, type AnalysisReview, formatDate } from '@finance/shared'

const props = defineProps<{ review: AnalysisReview }>()
const { t } = useI18n()

type Row = AnalysisForecast['rows'][number]
const label = (row: Row) =>
  ['fixed', 'variable', 'saving'].includes(row.key) ? t(`forecast.rows.${row.key}`) : row.label
const sign = (row: Row) => (row.kind === 'income' ? 1 : -1)
/** Negates without producing -0. */
const signed = (value: number) => (value === 0 ? 0 : value)

/** Rows of the actual result and of the forecast, matched by key. */
const rows = computed(() => {
  const asOf = new Map((props.review.asOf?.rows ?? []).map((row) => [row.key, row]))
  const keys = [...props.review.actual.rows.map((row) => row.key)]
  for (const key of asOf.keys()) if (!keys.includes(key)) keys.push(key)
  const actual = new Map(props.review.actual.rows.map((row) => [row.key, row]))
  return keys.map((key) => {
    const base = (actual.get(key) ?? asOf.get(key))!
    const actualCents = signed(sign(base) * (actual.get(key)?.totalCents ?? 0))
    const expectedCents = asOf.has(key) ? signed(sign(base) * asOf.get(key)!.totalCents) : null
    return {
      key,
      label: label(base),
      actualCents,
      expectedCents,
      differenceCents: expectedCents === null ? null : actualCents - expectedCents,
    }
  })
})
const surplus = computed(() => ({
  actual: props.review.actual.surplusCents.total,
  expected: props.review.asOf?.surplusCents.total ?? null,
}))
</script>

<template>
  <div class="space-y-4" data-testid="forecast-review">
    <UAlert
      v-if="review.reason === 'no-data'"
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      :title="t('forecast.review.noData')"
      data-testid="forecast-review-nodata"
    />
    <template v-if="review.scope === 'month'">
      <UAlert
        v-if="review.inRange !== null"
        :color="review.inRange ? 'success' : 'warning'"
        variant="subtle"
        :icon="review.inRange ? 'i-lucide-circle-check' : 'i-lucide-circle-alert'"
        :title="review.inRange ? t('forecast.review.inRange') : t('forecast.review.outOfRange')"
        data-testid="forecast-review-inrange"
      />
      <div class="grid gap-3 sm:grid-cols-3">
        <UCard data-testid="forecast-review-end">
          <p class="text-sm text-muted">
            {{ t('forecast.review.actualEnd', { date: formatDate(review.to) }) }}
          </p>
          <p class="text-xl font-bold"><Money :cents="review.actual.expectedBalanceCents" /></p>
          <p v-if="review.asOf" class="text-xs text-muted">
            {{ t('forecast.review.expected') }}
            <Money :cents="review.asOf.expectedBalanceCents" />
            <template v-if="review.asOf.rangeCents">
              ({{ t('forecast.range') }} <Money :cents="review.asOf.rangeCents.low" /> –
              <Money :cents="review.asOf.rangeCents.high" />)
            </template>
          </p>
        </UCard>
        <UCard data-testid="forecast-review-surplus">
          <p class="text-sm text-muted">{{ t('forecast.review.actualSurplus') }}</p>
          <p class="text-xl font-bold"><Money :cents="surplus.actual" signed colored /></p>
        </UCard>
        <UCard v-if="surplus.expected !== null" data-testid="forecast-review-expected">
          <p class="text-sm text-muted">{{ t('forecast.review.expectedSurplus') }}</p>
          <p class="text-xl font-bold"><Money :cents="surplus.expected" signed colored /></p>
        </UCard>
      </div>
      <UCard data-testid="forecast-review-table">
        <template #header>
          <h2 class="font-semibold">
            {{
              review.asOfDate
                ? t('forecast.review.title', {
                    period: review.label,
                    date: formatDate(review.asOfDate),
                  })
                : t('forecast.review.titleNoData', { period: review.label })
            }}
          </h2>
        </template>
        <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <table class="w-full min-w-[520px] text-sm">
            <thead class="text-left text-muted">
              <tr class="border-b border-default">
                <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium" />
                <th class="py-2 pr-2 text-right font-medium">{{ t('forecast.review.actual') }}</th>
                <th class="py-2 pr-2 text-right font-medium">
                  {{ t('forecast.review.expected') }}
                </th>
                <th class="py-2 text-right font-medium">{{ t('forecast.review.difference') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in rows"
                :key="row.key"
                class="border-b border-default"
                :data-testid="`review-row-${row.key}`"
              >
                <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">{{ row.label }}</td>
                <td class="py-2 pr-2 text-right"><Money :cents="row.actualCents" colored /></td>
                <td class="py-2 pr-2 text-right">
                  <Money v-if="row.expectedCents !== null" :cents="row.expectedCents" colored />
                  <span v-else class="text-muted">–</span>
                </td>
                <td class="py-2 text-right">
                  <Money
                    v-if="row.differenceCents !== null"
                    :cents="row.differenceCents"
                    signed
                    colored
                  />
                  <span v-else class="text-muted">–</span>
                </td>
              </tr>
              <tr class="font-bold" data-testid="review-row-surplus">
                <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">
                  {{ t('forecast.surplus') }}
                </td>
                <td class="py-2 pr-2 text-right">
                  <Money :cents="surplus.actual" signed colored />
                </td>
                <td class="py-2 pr-2 text-right">
                  <Money
                    v-if="surplus.expected !== null"
                    :cents="surplus.expected"
                    signed
                    colored
                  />
                  <span v-else class="text-muted">–</span>
                </td>
                <td class="py-2 text-right">
                  <Money
                    v-if="surplus.expected !== null"
                    :cents="surplus.actual - surplus.expected"
                    signed
                    colored
                  />
                  <span v-else class="text-muted">–</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>
      <ForecastChart
        :data="review.asOf ?? review.actual"
        :compare="review.asOf ? review.actual.course : undefined"
      />
    </template>
    <UCard v-else data-testid="forecast-review-year">
      <template #header>
        <h2 class="font-semibold">
          {{ t('forecast.review.yearTitle', { period: review.label }) }}
        </h2>
      </template>
      <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
        <table class="w-full min-w-[640px] text-sm">
          <thead class="text-left text-muted">
            <tr class="border-b border-default">
              <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium">
                {{ t('forecast.review.month') }}
              </th>
              <th class="py-2 pr-2 text-right font-medium">
                {{ t('forecast.review.expectedSurplus') }}
              </th>
              <th class="py-2 pr-2 text-right font-medium">
                {{ t('forecast.review.actualSurplus') }}
              </th>
              <th class="py-2 pr-2 text-right font-medium">
                {{ t('forecast.review.expectedBalance') }}
              </th>
              <th class="py-2 pr-2 text-right font-medium">
                {{ t('forecast.review.actualBalance') }}
              </th>
              <th class="py-2 text-right font-medium">{{ t('forecast.review.range') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="month in review.months"
              :key="month.from"
              class="border-b border-default last:border-0"
              :data-testid="`review-month-${month.from}`"
            >
              <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 whitespace-nowrap">
                {{ month.label }}
              </td>
              <td class="py-2 pr-2 text-right">
                <Money
                  v-if="month.expectedSurplusCents !== null"
                  :cents="month.expectedSurplusCents"
                  signed
                  colored
                />
                <span v-else class="text-muted">–</span>
              </td>
              <td class="py-2 pr-2 text-right">
                <Money :cents="month.actualSurplusCents" signed colored />
              </td>
              <td class="py-2 pr-2 text-right">
                <Money
                  v-if="month.expectedBalanceCents !== null"
                  :cents="month.expectedBalanceCents"
                />
                <span v-else class="text-muted">–</span>
              </td>
              <td class="py-2 pr-2 text-right"><Money :cents="month.actualBalanceCents" /></td>
              <td class="py-2 text-right">
                <template v-if="month.inRange === null">–</template>
                <span v-else :class="month.inRange ? 'text-success' : 'text-warning'">
                  {{ month.inRange ? t('forecast.review.yes') : t('forecast.review.no') }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>
    <p class="text-xs text-muted" data-testid="forecast-review-stored">
      {{ t('forecast.review.stored') }}
    </p>
  </div>
</template>
