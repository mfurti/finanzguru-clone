<script setup lang="ts">
/** Analyse › Verträge (018 US3): totals, areas and the contracts of the chosen tab. */
import type { ContractRow, ContractSummary } from '@finance/shared'

const { t } = useI18n()
useHead({ title: t('accountAnalysis.views.contracts') })
const route = useRoute()
const router = useRouter()

const TABS = ['active', 'cancelled'] as const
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
  query: computed(() => ({ status: tab.value })),
  default: () => [],
})

const formOpen = ref(false)
const editing = ref<ContractRow | null>(null)
function add(): void {
  editing.value = null
  formOpen.value = true
}
function open(row: ContractRow): void {
  editing.value = row
  formOpen.value = true
}
async function saved(): Promise<void> {
  await Promise.all([refreshRows(), refreshSummary()])
}
</script>

<template>
  <section class="space-y-4">
    <h1 class="sr-only">{{ t('accountAnalysis.views.contracts') }}</h1>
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
    <template v-if="summary">
      <ContractsSummary :summary="summary" />
      <ContractAreas v-if="tab === 'active' && summary.byArea.length > 0" :summary="summary" />
    </template>
    <ContractsTable :rows="rows ?? []" @open="open" />
    <ContractFormModal v-model:open="formOpen" :contract="editing" @saved="saved" />
  </section>
</template>
