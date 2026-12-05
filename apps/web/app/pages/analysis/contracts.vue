<script setup lang="ts">
/**
 * Analyse › Verträge (018 US3): reminders, totals, areas, the contracts of the chosen tab or
 * the suggestions; `?contract=<id>` opens a contract's detail.
 */
import type {
  ContractDetail,
  ContractRow,
  ContractSuggestion,
  ContractSummary,
} from '@finance/shared'
import type { ContractPrefill } from '~/components/contracts/ContractFormModal.vue'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.contracts') })
const route = useRoute()
const router = useRouter()

const TABS = ['active', 'cancelled', 'suggestions'] as const
type Tab = (typeof TABS)[number]
const tab = computed<Tab>({
  get: () =>
    (TABS as readonly string[]).includes(String(route.query.tab))
      ? (route.query.tab as Tab)
      : 'active',
  set: (value) => {
    const query = { ...route.query }
    if (value === 'active') delete query.tab
    else query.tab = value
    void router.replace({ query })
  },
})
const tabItems = computed(() =>
  TABS.map((value) => ({ value, label: t(`contracts.tabs.${value}`) })),
)

const { data: summary, refresh: refreshSummary } =
  await useApi<ContractSummary>('/api/contracts/summary')
const { data: rows, refresh: refreshRows } = await useApi<ContractRow[]>('/api/contracts', {
  query: computed(() => ({ status: tab.value === 'cancelled' ? 'cancelled' : 'active' })),
  default: () => [],
})
const { data: suggestions, refresh: refreshSuggestions } = await useApi<ContractSuggestion[]>(
  '/api/contracts/suggestions',
  { default: () => [] },
)

/** Detail slideover, driven by `?contract=` so reminders can link to it. */
const detailId = computed(() =>
  typeof route.query.contract === 'string' ? route.query.contract : null,
)
const detailOpen = computed({
  get: () => !!detailId.value,
  set: (value) => {
    if (value) return
    const query = { ...route.query }
    delete query.contract
    void router.replace({ query })
  },
})
function open(row: ContractRow): void {
  void router.replace({ query: { ...route.query, contract: row.id } })
}

const formOpen = ref(false)
const editing = ref<ContractRow | null>(null)
const prefill = ref<ContractPrefill | null>(null)
function add(): void {
  editing.value = null
  prefill.value = null
  formOpen.value = true
}
function edit(contract: ContractDetail): void {
  editing.value = contract
  prefill.value = null
  formOpen.value = true
}
function accept(item: ContractSuggestion): void {
  editing.value = null
  prefill.value = {
    counterparty: item.counterparty,
    area: item.area,
    amountCents: item.amountCents,
    direction: item.direction,
    interval: item.interval,
    startDate: item.firstDate,
    categoryId: item.categoryId,
    accountId: item.accountId,
  }
  formOpen.value = true
}
async function dismiss(key: string): Promise<void> {
  await apiFetch(`/api/contracts/suggestions/${encodeURIComponent(key)}/dismiss`, {
    method: 'POST',
  })
  await refreshSuggestions()
}
async function changed(): Promise<void> {
  await Promise.all([refreshRows(), refreshSummary(), refreshSuggestions()])
  await refreshNuxtData('contract-reminders')
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.contracts') }}</h1>
    <ContractReminderBanner />
    <div class="flex flex-wrap items-center justify-between gap-2">
      <UTabs
        v-model="tab"
        :items="tabItems"
        :content="false"
        size="sm"
        data-testid="contracts-tabs"
      />
      <UButton
        icon="i-lucide-plus"
        :label="t('contracts.add')"
        data-testid="contract-add"
        @click="add"
      />
    </div>
    <template v-if="tab === 'suggestions'">
      <ContractSuggestions :suggestions="suggestions ?? []" @accept="accept" @dismiss="dismiss" />
    </template>
    <template v-else>
      <template v-if="summary">
        <ContractsSummary :summary="summary" />
        <ContractAreas v-if="tab === 'active' && summary.byArea.length > 0" :summary="summary" />
      </template>
      <ContractsTable :rows="rows ?? []" @open="open" />
    </template>
    <ContractDetail v-model:open="detailOpen" :id="detailId" @changed="changed" @edit="edit" />
    <ContractFormModal
      v-model:open="formOpen"
      :contract="editing"
      :prefill="prefill"
      @saved="changed"
    />
  </section>
</template>
