<script setup lang="ts">
/**
 * Figures of the month (or months) selected in Geldfluss (019 US2, R6): income, expenses,
 * saved, saldo, savings rate, the change against the same month a year earlier and a link
 * to its bookings. For a quarter or year it shows the sums of its months.
 */
import type { FlowMonth } from '@finance/shared'

const props = defineProps<{
  label: string
  from: string
  to: string
  months: FlowMonth[]
  accounts?: string
}>()
const { t } = useI18n()

const sum = (pick: (month: FlowMonth) => number) =>
  props.months.reduce((total, month) => total + pick(month), 0)
const income = computed(() => sum((month) => month.incomeCents))
const consumption = computed(() => sum((month) => month.consumptionCents))
const saved = computed(() => sum((month) => month.savedCents))
const saldo = computed(() => sum((month) => month.saldoCents))
const savingsRate = computed(() => {
  if (props.months.length === 1) return props.months[0]!.savingsRate
  return income.value > 0 ? ((income.value - consumption.value) / income.value).toFixed(6) : null
})
/** Prior-year change only for a single month (the API compares month by month). */
const single = computed(() => (props.months.length === 1 ? props.months[0]! : null))
const bookings = computed(() => ({
  path: '/transactions',
  query: {
    from: props.from,
    to: props.to,
    ...(props.accounts ? { accounts: props.accounts } : {}),
  },
}))
</script>

<template>
  <UCard data-testid="flow-month-card">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">{{ label }}</h2>
        <UButton
          size="sm"
          variant="soft"
          color="neutral"
          icon="i-lucide-list"
          :to="bookings"
          :label="t('accountAnalysis.flow.bookings')"
          data-testid="flow-month-bookings"
        />
      </div>
    </template>
    <dl class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.flow.income') }}</dt>
        <dd class="font-semibold" data-testid="flow-month-income">
          <Money :cents="income" colored />
        </dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.flow.consumption') }}</dt>
        <dd class="font-semibold" data-testid="flow-month-consumption">
          <Money :cents="consumption ? -consumption : 0" colored />
        </dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.flow.saved') }}</dt>
        <dd class="font-semibold"><Money :cents="saved" /></dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.flow.saldo') }}</dt>
        <dd class="font-semibold" data-testid="flow-month-saldo">
          <Money :cents="saldo" signed colored />
        </dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.kpi.savingsRate') }}</dt>
        <dd class="font-semibold"><Percent :value="savingsRate" /></dd>
      </div>
      <div>
        <dt class="text-muted">{{ t('accountAnalysis.flow.yoy') }}</dt>
        <dd class="font-semibold" data-testid="flow-month-yoy">
          <template
            v-if="single && (single.incomeChange !== null || single.consumptionChange !== null)"
          >
            <span class="block">
              {{ t('accountAnalysis.flow.income') }}
              <Percent :value="single.incomeChange" signed />
            </span>
            <span class="block">
              {{ t('accountAnalysis.flow.yoyExpenses') }}
              <Percent :value="single.consumptionChange" signed />
            </span>
          </template>
          <template v-else>–</template>
        </dd>
      </div>
    </dl>
  </UCard>
</template>
