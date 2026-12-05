<script setup lang="ts">
/**
 * Detail of one contract in a slideover (018 US3): terms, next payment, last day to cancel
 * and the linked payments, which the owner can unlink or link again; mark as cancelled,
 * edit and delete.
 */
import { type ContractDetail, formatDate } from '@finance/shared'
import type { FetchError } from 'ofetch'

const props = defineProps<{ id: string | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ changed: []; edit: [contract: ContractDetail] }>()
const { t } = useI18n()

const detail = ref<ContractDetail | null>(null)
const error = ref<string | null>(null)
const cancelDate = ref('')
const confirmDelete = ref(false)

async function load(): Promise<void> {
  if (!props.id) return
  error.value = null
  detail.value = await apiFetch<ContractDetail>(`/api/contracts/${props.id}`)
  cancelDate.value = detail.value.contractEnd?.endDate ?? ''
}
watch(
  () => [open.value, props.id] as const,
  ([isOpen]) => {
    confirmDelete.value = false
    if (isOpen) void load()
  },
  { immediate: true },
)

async function run(action: () => Promise<unknown>): Promise<void> {
  try {
    await action()
    await load()
    emit('changed')
  } catch (cause) {
    error.value = (cause as FetchError).data?.statusMessage ?? t('forms.failed')
  }
}
const unlink = (transactionId: string, mode: 'auto' | 'linked') =>
  run(() =>
    mode === 'linked'
      ? apiFetch(`/api/contracts/${props.id}/links/${transactionId}`, { method: 'DELETE' })
      : apiFetch(`/api/contracts/${props.id}/links`, {
          method: 'POST',
          body: { transactionId, mode: 'unlinked' },
        }),
  )
const cancel = () =>
  run(() =>
    apiFetch(`/api/contracts/${props.id}/cancel`, {
      method: 'POST',
      body: { endDate: cancelDate.value },
    }),
  )
async function remove(): Promise<void> {
  try {
    await apiFetch(`/api/contracts/${props.id}`, { method: 'DELETE' })
    open.value = false
    emit('changed')
  } catch (cause) {
    error.value = (cause as FetchError).data?.statusMessage ?? t('forms.failed')
  }
}
const terms = computed(() => {
  const c = detail.value
  if (!c) return []
  return [
    [t('contracts.form.counterparty'), c.counterparty],
    [t('contracts.form.area'), t(`contracts.areas.${c.area}`)],
    [t('contracts.form.interval'), t(`insurance.intervals.${c.interval}`)],
    [t('contracts.form.start'), formatDate(c.startDate)],
    [
      t('contracts.form.minimumTerm'),
      c.minimumTermMonths ? t('contracts.detail.months', { n: c.minimumTermMonths }) : '–',
    ],
    [t('contracts.form.notice'), t('contracts.detail.months', { n: c.noticeMonths })],
    [
      t('contracts.form.renewal'),
      c.renewal === 'extend'
        ? t('contracts.detail.extends', { n: c.renewalMonths ?? 0 })
        : t('contracts.form.renewalMonthly'),
    ],
    [t('contracts.form.contractNumber'), c.contractNumber ?? '–'],
  ] as const
})
</script>

<template>
  <USlideover v-model:open="open" :title="detail?.name ?? ''" data-testid="contract-detail">
    <template #body>
      <div v-if="detail" class="space-y-5">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <p class="text-sm text-muted">{{ t('contracts.columns.amount') }}</p>
            <p class="text-lg font-bold"><Money :cents="detail.amountCents" /></p>
            <p class="text-xs text-muted">
              <Money :cents="detail.monthlyCents" /> {{ t('contracts.detail.perMonth') }}
            </p>
          </div>
          <div>
            <p class="text-sm text-muted">{{ t('contracts.columns.next') }}</p>
            <p class="text-lg font-bold">
              {{ detail.nextPaymentDate ? formatDate(detail.nextPaymentDate) : '–' }}
            </p>
          </div>
          <div v-if="detail.contractEnd" class="col-span-2" data-testid="contract-detail-end">
            <p class="text-sm text-muted">{{ t('contracts.columns.cancellableBy') }}</p>
            <p class="font-semibold text-warning">
              {{ formatDate(detail.contractEnd.cancellableBy) }}
              <span class="font-normal text-muted">
                · {{ t('contracts.detail.end', { date: formatDate(detail.contractEnd.endDate) }) }}
              </span>
            </p>
          </div>
          <div v-if="detail.priceChange" class="col-span-2 text-sm">
            <UBadge
              :color="
                detail.priceChange.toCents > detail.priceChange.fromCents ? 'warning' : 'success'
              "
              variant="soft"
              :label="
                detail.priceChange.toCents > detail.priceChange.fromCents
                  ? t('contracts.pricier')
                  : t('contracts.cheaper')
              "
            />
            {{ t('contracts.detail.priceChange', { date: formatDate(detail.priceChange.date) }) }}
            <Money :cents="detail.priceChange.fromCents" /> →
            <Money :cents="detail.priceChange.toCents" />
          </div>
        </div>

        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <template v-for="[label, value] in terms" :key="label">
            <dt class="text-muted">{{ label }}</dt>
            <dd>{{ value }}</dd>
          </template>
        </dl>

        <div>
          <h3 class="mb-2 font-semibold">{{ t('contracts.detail.payments') }}</h3>
          <p v-if="detail.payments.length === 0" class="text-sm text-muted">
            {{ t('contracts.detail.noPayments') }}
          </p>
          <ul class="divide-y divide-default text-sm" data-testid="contract-payments">
            <li
              v-for="payment in detail.payments"
              :key="payment.transactionId"
              class="flex items-center gap-2 py-1.5"
            >
              <span class="w-24">{{ formatDate(payment.date) }}</span>
              <Money :cents="payment.amountCents" colored class="flex-1 text-right" />
              <UButton
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-unlink"
                :aria-label="t('contracts.detail.unlink')"
                :data-testid="`contract-unlink-${payment.transactionId}`"
                @click="unlink(payment.transactionId, payment.mode)"
              />
            </li>
          </ul>
        </div>

        <div v-if="detail.status === 'active' && !detail.cancelledAt" class="space-y-2">
          <h3 class="font-semibold">{{ t('contracts.detail.cancelTitle') }}</h3>
          <div class="flex flex-wrap items-end gap-2">
            <UFormField :label="t('contracts.detail.endDate')">
              <UInput v-model="cancelDate" type="date" data-testid="contract-cancel-date" />
            </UFormField>
            <UButton
              color="neutral"
              variant="soft"
              :disabled="!cancelDate"
              :label="t('contracts.detail.markCancelled')"
              data-testid="contract-cancel"
              @click="cancel"
            />
          </div>
        </div>
        <UAlert v-if="error" color="error" variant="subtle" :title="error" />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-between gap-2">
        <UButton
          v-if="!confirmDelete"
          color="error"
          variant="ghost"
          :label="t('common.delete')"
          data-testid="contract-delete"
          @click="confirmDelete = true"
        />
        <UButton
          v-else
          color="error"
          :label="t('contracts.detail.confirmDelete')"
          data-testid="contract-delete-confirm"
          @click="remove"
        />
        <UButton
          v-if="detail"
          :label="t('common.edit')"
          data-testid="contract-edit"
          @click="emit('edit', detail)"
        />
      </div>
    </template>
  </USlideover>
</template>
