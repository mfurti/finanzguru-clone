<script setup lang="ts">
/** Add or edit a one-off expected amount (018 US4, FR-018). */
import type { ExpectedAmountDto, MoneyDirection } from '@finance/shared'
import type { FetchError } from 'ofetch'

const props = defineProps<{ amount?: ExpectedAmountDto | null }>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [] }>()
const { t } = useI18n()

const form = reactive({ label: '', amount: 0, direction: 'in' as MoneyDirection, date: '' })
const error = ref<string | null>(null)
watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = null
  const a = props.amount
  Object.assign(form, {
    label: a?.label ?? '',
    amount: (a?.amountCents ?? 0) / 100,
    direction: a?.direction ?? 'in',
    date: a?.date ?? new Date().toISOString().slice(0, 10),
  })
})
const directionItems = computed(() => [
  { value: 'in', label: t('forecast.amount.in') },
  { value: 'out', label: t('forecast.amount.out') },
])
async function submit(): Promise<void> {
  const body = {
    label: form.label,
    amountCents: Math.round(form.amount * 100),
    direction: form.direction,
    date: form.date,
  }
  try {
    if (props.amount)
      await apiFetch(`/api/expected-amounts/${props.amount.id}`, { method: 'PATCH', body })
    else await apiFetch('/api/expected-amounts', { method: 'POST', body })
    emit('saved')
    open.value = false
  } catch (cause) {
    error.value = (cause as FetchError).data?.statusMessage ?? t('forms.failed')
  }
}
</script>

<template>
  <UModal v-model:open="open" :title="t('forecast.amount.title')">
    <template #body>
      <form id="expected-form" class="grid gap-3 sm:grid-cols-2" @submit.prevent="submit">
        <UFormField :label="t('forecast.amount.label')" required class="sm:col-span-2">
          <UInput
            v-model="form.label"
            maxlength="80"
            required
            class="w-full"
            data-testid="expected-label"
          />
        </UFormField>
        <UFormField :label="t('forecast.amount.direction')">
          <USelect v-model="form.direction" :items="directionItems" class="w-full" />
        </UFormField>
        <UFormField :label="t('forecast.amount.amount')" required>
          <UInputNumber
            v-model="form.amount"
            :min="0"
            :step="0.01"
            :format-options="{ style: 'currency', currency: 'EUR' }"
            locale="de-DE"
            class="w-full"
            data-testid="expected-amount"
          />
        </UFormField>
        <UFormField :label="t('forecast.amount.date')" required>
          <UInput
            v-model="form.date"
            type="date"
            required
            class="w-full"
            data-testid="expected-date"
          />
        </UFormField>
        <UAlert v-if="error" color="error" variant="subtle" :title="error" class="sm:col-span-2" />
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
          form="expected-form"
          :disabled="!form.label || form.amount <= 0 || !form.date"
          :label="t('common.save')"
          data-testid="expected-save"
        />
      </div>
    </template>
  </UModal>
</template>
