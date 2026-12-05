<script setup lang="ts">
/**
 * Analyse › Prognose (018 US4): income-surplus statement with actual and expected parts,
 * expected balance at the end of the month or year with its range and lowest point, the
 * owner's one-off expected amounts and an optional lower limit. Labelled as an estimate.
 */
import { type AnalysisForecast, type ExpectedAmountDto, formatDate } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.forecast') })
const route = useRoute()
const router = useRouter()
const { accountsParam } = useAnalysisQuery()
const { settings, update } = useSettings()

const scope = computed<'month' | 'year'>({
  get: () => (route.query.scope === 'year' ? 'year' : 'month'),
  set: (value) => {
    const query = { ...route.query }
    if (value === 'month') delete query.scope
    else query.scope = value
    void router.replace({ query })
  },
})
const scopeItems = computed(() => [
  { value: 'month', label: t('forecast.scope.month') },
  { value: 'year', label: t('forecast.scope.year') },
])
const { data, refresh } = await useApi<AnalysisForecast>('/api/account-analysis/forecast', {
  query: computed(() => ({ accounts: accountsParam.value, scope: scope.value })),
})
const { data: amounts, refresh: refreshAmounts } = await useApi<ExpectedAmountDto[]>(
  '/api/expected-amounts',
  { default: () => [] },
)

const amountOpen = ref(false)
const editing = ref<ExpectedAmountDto | null>(null)
function addAmount(): void {
  editing.value = null
  amountOpen.value = true
}
function editAmount(amount: ExpectedAmountDto): void {
  editing.value = amount
  amountOpen.value = true
}
async function removeAmount(id: string): Promise<void> {
  await apiFetch(`/api/expected-amounts/${id}`, { method: 'DELETE' })
  await reload()
}
async function reload(): Promise<void> {
  await Promise.all([refresh(), refreshAmounts()])
}

const limitEuros = ref<number | null>(
  settings.value.forecastLowerLimitCents === null
    ? null
    : settings.value.forecastLowerLimitCents / 100,
)
async function saveLimit(): Promise<void> {
  await update({
    forecastLowerLimitCents:
      limitEuros.value === null || Number.isNaN(limitEuros.value)
        ? null
        : Math.round(limitEuros.value * 100),
  })
  await refresh()
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.forecast') }}</h1>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <UTabs
        v-model="scope"
        :items="scopeItems"
        :content="false"
        size="sm"
        data-testid="forecast-scope"
      />
      <UBadge color="neutral" variant="soft" :label="t('forecast.estimate')" icon="i-lucide-info" />
    </div>
    <template v-if="data">
      <UAlert
        v-if="data.belowLimit"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="
          t('forecast.limitWarning', {
            date: formatDate(data.lowest.date),
          })
        "
        data-testid="forecast-limit-warning"
      />
      <UAlert
        v-if="data.missing.length > 0 || (data.basisMonths > 0 && data.basisMonths < 3)"
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        :title="
          data.missing.includes('variable')
            ? t('forecast.missing.variable')
            : data.missing.includes('income')
              ? t('forecast.missing.income')
              : t('forecast.missing.fewMonths', { n: data.basisMonths })
        "
        data-testid="forecast-missing"
      />
      <div class="grid gap-3 sm:grid-cols-3">
        <UCard data-testid="forecast-today">
          <p class="text-sm text-muted">{{ t('forecast.today') }}</p>
          <p class="text-xl font-bold"><Money :cents="data.balanceTodayCents" /></p>
        </UCard>
        <UCard data-testid="forecast-balance">
          <p class="text-sm text-muted">
            {{ t('forecast.expectedOn', { date: formatDate(data.to) }) }}
          </p>
          <p class="text-xl font-bold"><Money :cents="data.expectedBalanceCents" /></p>
          <p v-if="data.rangeCents" class="text-xs text-muted" data-testid="forecast-range">
            {{ t('forecast.range') }} <Money :cents="data.rangeCents.low" /> –
            <Money :cents="data.rangeCents.high" />
          </p>
        </UCard>
        <UCard data-testid="forecast-surplus-tile">
          <p class="text-sm text-muted">
            {{ t('forecast.expectedSurplus', { period: data.label }) }}
          </p>
          <p class="text-xl font-bold"><Money :cents="data.surplusCents.total" signed colored /></p>
          <p class="text-xs text-muted" data-testid="forecast-lowest">
            {{ t('forecast.lowest', { date: formatDate(data.lowest.date) }) }}
            <Money :cents="data.lowest.balanceCents" />
          </p>
        </UCard>
      </div>
      <div class="grid gap-4 xl:grid-cols-2">
        <ForecastTable :data="data" />
        <ForecastChart :data="data" />
      </div>
    </template>
    <div class="grid gap-4 lg:grid-cols-2">
      <UCard data-testid="expected-amounts">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold">{{ t('forecast.amount.list') }}</h2>
            <UButton
              size="sm"
              icon="i-lucide-plus"
              :label="t('forecast.amount.add')"
              data-testid="expected-add"
              @click="addAmount"
            />
          </div>
        </template>
        <p v-if="(amounts ?? []).length === 0" class="text-sm text-muted">
          {{ t('forecast.amount.empty') }}
        </p>
        <ul class="divide-y divide-default text-sm">
          <li
            v-for="amount in amounts"
            :key="amount.id"
            class="flex items-center gap-2 py-1.5"
            :data-testid="`expected-row-${amount.id}`"
          >
            <span class="w-24">{{ formatDate(amount.date) }}</span>
            <span class="flex-1 truncate">{{ amount.label }}</span>
            <Money
              :cents="amount.direction === 'in' ? amount.amountCents : -amount.amountCents"
              colored
            />
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-pencil"
              :aria-label="t('common.edit')"
              @click="editAmount(amount)"
            />
            <UButton
              size="xs"
              variant="ghost"
              color="neutral"
              icon="i-lucide-trash-2"
              :aria-label="t('common.delete')"
              @click="removeAmount(amount.id)"
            />
          </li>
        </ul>
      </UCard>
      <UCard data-testid="forecast-limit">
        <template #header>
          <h2 class="font-semibold">{{ t('forecast.limit.title') }}</h2>
        </template>
        <div class="flex flex-wrap items-end gap-2">
          <UFormField :label="t('forecast.limit.label')" :hint="t('forms.optional')">
            <UInputNumber
              v-model="limitEuros"
              :min="0"
              :step="10"
              :format-options="{ style: 'currency', currency: 'EUR' }"
              locale="de-DE"
              data-testid="forecast-limit-input"
            />
          </UFormField>
          <UButton :label="t('common.save')" data-testid="forecast-limit-save" @click="saveLimit" />
        </div>
        <p class="mt-2 text-xs text-muted">{{ t('forecast.limit.hint') }}</p>
      </UCard>
    </div>
    <UCard>
      <h2 class="mb-2 font-semibold">{{ t('forecast.how.title') }}</h2>
      <ul class="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>{{ t('forecast.how.income') }}</li>
        <li>{{ t('forecast.how.fixed') }}</li>
        <li>{{ t('forecast.how.variable') }}</li>
        <li>{{ t('forecast.how.balance') }}</li>
      </ul>
    </UCard>
    <ExpectedAmountModal v-model:open="amountOpen" :amount="editing" @saved="reload" />
  </section>
</template>
