<script setup lang="ts">
/** Analyse › Zinsen & Gebühren (018 US7): interest, fees and credit interest per year. */
import type { AnalysisInterest } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.interest') })
const { accountsParam } = useAnalysisQuery()
const { data } = await useApi<AnalysisInterest>('/api/account-analysis/interest', {
  query: computed(() => ({ accounts: accountsParam.value })),
})
const used = computed(() =>
  data.value
    ? [
        data.value.categories.interest,
        data.value.categories.fees,
        data.value.categories.creditInterest,
      ]
        .filter((item) => item !== null)
        .map((item) => item!.name)
        .join(', ')
    : '',
)
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.interest') }}</h1>
    <template v-if="data">
      <EmptyState
        v-if="data.years.length === 0"
        icon="i-lucide-percent"
        :title="t('interest.emptyTitle')"
        :description="t('interest.emptyDescription', { categories: used })"
        data-testid="interest-empty"
      />
      <template v-else>
        <UAlert
          v-if="data.feeAccounts.length > 0"
          color="warning"
          variant="subtle"
          icon="i-lucide-receipt"
          :title="t('interest.feeAccounts')"
          data-testid="fee-accounts"
        >
          <template #description>
            <ul>
              <li v-for="acc in data.feeAccounts" :key="acc.id">
                {{ acc.name }}: <Money :cents="-acc.feesCents" />
              </li>
            </ul>
          </template>
        </UAlert>
        <UCard data-testid="interest-table">
          <template #header>
            <h2 class="font-semibold">{{ t('interest.perYear') }}</h2>
          </template>
          <div class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            <table class="w-full min-w-[520px] text-sm">
              <thead class="text-left text-muted">
                <tr class="border-b border-default">
                  <th class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2 font-medium">
                    {{ t('interest.year') }}
                  </th>
                  <th class="py-2 pr-2 text-right font-medium">{{ t('interest.interest') }}</th>
                  <th class="py-2 pr-2 text-right font-medium">{{ t('interest.fees') }}</th>
                  <th class="py-2 pr-2 text-right font-medium">{{ t('interest.credit') }}</th>
                  <th class="py-2 text-right font-medium">{{ t('interest.net') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in data.years"
                  :key="row.year"
                  class="border-b border-default last:border-0"
                >
                  <td class="sticky left-0 z-10 bg-(--app-card) py-2 pr-2">{{ row.year }}</td>
                  <td class="py-2 pr-2 text-right"><Money :cents="row.interestCents" colored /></td>
                  <td class="py-2 pr-2 text-right"><Money :cents="-row.feesCents" colored /></td>
                  <td class="py-2 pr-2 text-right">
                    <Money :cents="-row.creditInterestCents" colored />
                  </td>
                  <td class="py-2 text-right font-semibold">
                    <Money :cents="row.netCents" signed colored />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3 text-xs text-muted">{{ t('interest.basis', { categories: used }) }}</p>
        </UCard>
      </template>
    </template>
  </section>
</template>
