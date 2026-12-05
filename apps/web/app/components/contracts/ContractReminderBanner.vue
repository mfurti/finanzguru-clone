<script setup lang="ts">
/** Reminder of contracts whose last day to cancel is near (018 R8, FR-014). */
import { type ContractReminder, formatDate } from '@finance/shared'

const { t } = useI18n()
const { data, refresh } = await useApi<ContractReminder[]>('/api/contracts/reminders', {
  key: 'contract-reminders',
  default: () => [],
})
async function dismiss(id: string): Promise<void> {
  await apiFetch(`/api/contracts/${id}/reminder/dismiss`, { method: 'POST' })
  await refresh()
}
</script>

<template>
  <div v-if="(data ?? []).length > 0" class="space-y-2" data-testid="contract-reminders">
    <UAlert
      v-for="item in data"
      :key="item.contractId"
      color="warning"
      variant="subtle"
      icon="i-lucide-bell"
      :title="
        t('contracts.reminder.title', { name: item.name, date: formatDate(item.cancellableBy) })
      "
      :description="t('contracts.reminder.description', { date: formatDate(item.endDate) })"
      :actions="[
        {
          label: t('contracts.reminder.open'),
          to: { path: '/analysis/contracts', query: { contract: item.contractId } },
          color: 'warning',
          variant: 'soft',
        },
        {
          label: t('contracts.reminder.dismiss'),
          color: 'neutral',
          variant: 'ghost',
          'data-testid': `contract-reminder-dismiss-${item.contractId}`,
          onClick: () => dismiss(item.contractId),
        },
      ]"
    />
  </div>
</template>
