<script setup lang="ts">
/**
 * Create or edit a contract (018 US3, FR-009). "Kündbar bis" is previewed live with the same
 * rule the API uses (`contractEnd`, R5). A suggestion can prefill the form.
 */
import {
  type AccountDto,
  BANK_ACCOUNT_TYPES,
  CONTRACT_AREAS,
  type ContractArea,
  contractEnd,
  type ContractRenewal,
  type ContractRow,
  formatDate,
  type MoneyDirection,
  PREMIUM_INTERVALS,
  type PremiumInterval,
} from '@finance/shared'
import type { FetchError } from 'ofetch'

export interface ContractPrefill {
  name?: string
  counterparty?: string
  area?: ContractArea
  amountCents?: number
  direction?: MoneyDirection
  interval?: PremiumInterval
  startDate?: string
  categoryId?: string | null
  accountId?: string | null
}

const props = defineProps<{ contract?: ContractRow | null; prefill?: ContractPrefill | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [contract: ContractRow] }>()
const { t } = useI18n()

const today = () => new Date().toISOString().slice(0, 10)
const empty = () => ({
  name: '',
  counterparty: '',
  area: 'other' as ContractArea,
  amount: 0,
  direction: 'out' as MoneyDirection,
  interval: 'monthly' as PremiumInterval,
  /** `any` = any bank account (a select item may not have an empty value). */
  accountId: 'any' as string,
  categoryId: null as string | null,
  startDate: today(),
  minimumTermMonths: null as number | null,
  noticeMonths: 0,
  renewal: 'monthly' as ContractRenewal,
  renewalMonths: null as number | null,
  contractNumber: '',
  note: '',
  reminderDays: 14,
})
const form = reactive(empty())
const error = ref<string | null>(null)
const busy = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = null
  const c = props.contract
  const p = props.prefill
  Object.assign(
    form,
    empty(),
    c
      ? {
          name: c.name,
          counterparty: c.counterparty,
          area: c.area === 'insurance' ? 'other' : c.area,
          amount: c.amountCents / 100,
          direction: c.direction,
          interval: c.interval,
          accountId: c.accountId ?? 'any',
          categoryId: c.categoryId,
          startDate: c.startDate,
          minimumTermMonths: c.minimumTermMonths,
          noticeMonths: c.noticeMonths,
          renewal: c.renewal,
          renewalMonths: c.renewalMonths,
          contractNumber: c.contractNumber ?? '',
          note: c.note ?? '',
          reminderDays: c.reminderDays,
        }
      : p
        ? {
            name: p.name ?? p.counterparty ?? '',
            counterparty: p.counterparty ?? '',
            area: p.area ?? 'other',
            amount: (p.amountCents ?? 0) / 100,
            direction: p.direction ?? 'out',
            interval: p.interval ?? 'monthly',
            accountId: p.accountId ?? 'any',
            categoryId: p.categoryId ?? null,
            startDate: p.startDate ?? today(),
          }
        : {},
  )
})

const { data: accounts } = useApi<AccountDto[]>('/api/accounts', {
  key: 'accounts',
  default: () => [],
})
const BANK: ReadonlySet<string> = new Set(BANK_ACCOUNT_TYPES)
const accountItems = computed(() => [
  { value: 'any', label: t('contracts.form.anyAccount') },
  ...(accounts.value ?? [])
    .filter((acc) => BANK.has(acc.type) && !acc.archivedAt)
    .map((acc) => ({ value: acc.id, label: acc.name })),
])
const areaItems = computed(() =>
  CONTRACT_AREAS.map((value) => ({ value, label: t(`contracts.areas.${value}`) })),
)
const intervalItems = computed(() =>
  PREMIUM_INTERVALS.map((value) => ({ value, label: t(`insurance.intervals.${value}`) })),
)
const directionItems = computed(() => [
  { value: 'out', label: t('contracts.form.out') },
  { value: 'in', label: t('contracts.form.in') },
])
const renewalItems = computed(() => [
  { value: 'monthly', label: t('contracts.form.renewalMonthly') },
  { value: 'extend', label: t('contracts.form.renewalExtend') },
])
watch(
  () => form.renewal,
  (renewal) => {
    if (renewal === 'monthly') form.renewalMonths = null
    else if (!form.renewalMonths) form.renewalMonths = 12
  },
)

/** Live preview of the next end and the last day to cancel (R5). */
const preview = computed(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.startDate)) return null
  try {
    return contractEnd(
      {
        startDate: form.startDate,
        interval: form.interval,
        minimumTermMonths: form.minimumTermMonths || null,
        noticeMonths: form.noticeMonths || 0,
        renewal: form.renewal,
        renewalMonths: form.renewal === 'extend' ? form.renewalMonths || 12 : null,
      },
      today(),
    )
  } catch {
    return null
  }
})

async function submit(): Promise<void> {
  busy.value = true
  error.value = null
  const body = {
    name: form.name,
    counterparty: form.counterparty,
    area: form.area,
    categoryId: form.categoryId,
    amountCents: Math.round(form.amount * 100),
    direction: form.direction,
    interval: form.interval,
    accountId: form.accountId === 'any' ? null : form.accountId,
    startDate: form.startDate,
    minimumTermMonths: form.minimumTermMonths || null,
    noticeMonths: form.noticeMonths || 0,
    renewal: form.renewal,
    renewalMonths: form.renewal === 'extend' ? form.renewalMonths : null,
    contractNumber: form.contractNumber || null,
    note: form.note || null,
    reminderDays: form.reminderDays,
  }
  try {
    const saved = props.contract
      ? await apiFetch<ContractRow>(`/api/contracts/${props.contract.id}`, {
          method: 'PATCH',
          body,
        })
      : await apiFetch<ContractRow>('/api/contracts', { method: 'POST', body })
    emit('saved', saved)
    open.value = false
  } catch (cause) {
    error.value = (cause as FetchError).data?.statusMessage ?? t('forms.failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="contract ? t('contracts.edit') : t('contracts.add')">
    <template #body>
      <form
        id="contract-form"
        class="space-y-3"
        data-testid="contract-form"
        @submit.prevent="submit"
      >
        <div class="grid gap-3 sm:grid-cols-2">
          <UFormField :label="t('contracts.form.name')" required>
            <UInput
              v-model="form.name"
              required
              maxlength="80"
              class="w-full"
              data-testid="contract-name"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.counterparty')" required>
            <UInput
              v-model="form.counterparty"
              required
              maxlength="200"
              class="w-full"
              data-testid="contract-counterparty"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.area')">
            <USelect
              v-model="form.area"
              :items="areaItems"
              class="w-full"
              data-testid="contract-area"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.direction')">
            <USelect v-model="form.direction" :items="directionItems" class="w-full" />
          </UFormField>
          <UFormField :label="t('contracts.form.amount')" required>
            <UInputNumber
              v-model="form.amount"
              :min="0"
              :step="0.01"
              :format-options="{ style: 'currency', currency: 'EUR' }"
              locale="de-DE"
              class="w-full"
              data-testid="contract-amount"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.interval')">
            <USelect v-model="form.interval" :items="intervalItems" class="w-full" />
          </UFormField>
          <UFormField :label="t('contracts.form.account')">
            <USelect v-model="form.accountId" :items="accountItems" class="w-full" />
          </UFormField>
          <UFormField :label="t('contracts.form.start')" required>
            <UInput
              v-model="form.startDate"
              type="date"
              required
              class="w-full"
              data-testid="contract-start"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.minimumTerm')" :hint="t('forms.optional')">
            <UInputNumber
              v-model="form.minimumTermMonths"
              :min="1"
              :max="120"
              class="w-full"
              data-testid="contract-term"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.notice')">
            <UInputNumber
              v-model="form.noticeMonths"
              :min="0"
              :max="24"
              class="w-full"
              data-testid="contract-notice"
            />
          </UFormField>
          <UFormField :label="t('contracts.form.renewal')">
            <USelect v-model="form.renewal" :items="renewalItems" class="w-full" />
          </UFormField>
          <UFormField v-if="form.renewal === 'extend'" :label="t('contracts.form.renewalMonths')">
            <UInputNumber v-model="form.renewalMonths" :min="1" :max="60" class="w-full" />
          </UFormField>
          <UFormField :label="t('contracts.form.reminderDays')">
            <UInputNumber v-model="form.reminderDays" :min="0" :max="90" class="w-full" />
          </UFormField>
          <UFormField :label="t('contracts.form.contractNumber')" :hint="t('forms.optional')">
            <UInput v-model="form.contractNumber" maxlength="60" class="w-full" />
          </UFormField>
        </div>
        <UFormField :label="t('contracts.form.note')" :hint="t('forms.optional')">
          <UTextarea v-model="form.note" :maxlength="2000" class="w-full" />
        </UFormField>
        <p v-if="preview" class="text-sm text-muted" data-testid="contract-preview">
          {{
            t('contracts.form.preview', {
              end: formatDate(preview.endDate),
              by: formatDate(preview.cancellableBy),
            })
          }}
        </p>
        <UAlert v-if="error" color="error" variant="subtle" :title="error" />
      </form>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          variant="ghost"
          color="neutral"
          :label="t('common.cancel')"
          @click="open = false"
        />
        <UButton
          type="submit"
          form="contract-form"
          :loading="busy"
          :disabled="!form.name || !form.counterparty || form.amount <= 0"
          :label="t('common.save')"
          data-testid="contract-save"
        />
      </div>
    </template>
  </UModal>
</template>
