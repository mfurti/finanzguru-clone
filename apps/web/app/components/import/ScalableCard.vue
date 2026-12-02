<script setup lang="ts">
import type { ConnectResponse, DataSourceDto, SyncStarted } from '@finance/shared'
import { FetchError } from 'ofetch'

/**
 * Scalable Capital connection (004 US1, FR-001): connect via Scalable's own
 * login, status, last sync, manual sync, disconnect. The daily sync is a
 * server setting and only shown here.
 */
const props = defineProps<{ source: DataSourceDto | null }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const toast = useToast()
const busy = ref<'connect' | 'sync' | 'disconnect' | 'complete' | null>(null)
/**
 * Login started on a server (015 T017/T018): Scalable forwards to a loopback address the
 * browser cannot open, so the owner pastes that address here to finish the connection.
 */
const pending = ref<{ authorizationUrl: string } | null>(null)
const pasted = ref('')
const pasteError = ref<string | null>(null)

/** Message the API gave for a refused request, else the generic error text. */
function reason(error: unknown): string {
  const data = (error as { data?: { statusMessage?: string } }).data
  return data?.statusMessage ?? t('common.error')
}

const status = computed(() => props.source?.status ?? 'disabled')
const connected = computed(() => status.value === 'active')
const badge = computed(
  () =>
    ({
      active: { color: 'success' as const, label: t('scalable.connected') },
      needs_reauth: { color: 'warning' as const, label: t('scalable.reauth') },
      error: { color: 'error' as const, label: t('scalable.error') },
      planned: { color: 'neutral' as const, label: t('scalable.disabled') },
      disabled: { color: 'neutral' as const, label: t('scalable.disabled') },
    })[status.value],
)
const lastSync = computed(() =>
  props.source?.lastSyncAt
    ? t('scalable.lastSync', { date: new Date(props.source.lastSyncAt).toLocaleString('de-DE') })
    : t('scalable.never'),
)

async function connect(): Promise<void> {
  busy.value = 'connect'
  try {
    const result = await apiFetch<ConnectResponse>('/api/sources/scalable/connect', {
      method: 'POST',
    })
    if (result.authorizationUrl) {
      if (result.redirectOrigin && result.redirectOrigin !== window.location.origin) {
        // Scalable forwards to an address this browser cannot open: guided paste step.
        pending.value = { authorizationUrl: result.authorizationUrl }
        pasted.value = ''
        pasteError.value = null
        return
      }
      // The owner logs in on Scalable's own page; Scalable redirects back to the callback.
      window.location.assign(result.authorizationUrl)
      return
    }
    toast.add({ title: t('scalable.connected'), color: 'success' })
    emit('changed')
  } catch (error) {
    toast.add({ title: reason(error), color: 'error' })
  } finally {
    busy.value = null
  }
}

async function sync(): Promise<void> {
  busy.value = 'sync'
  try {
    await apiFetch<SyncStarted>(`/api/sources/${props.source!.id}/sync`, { method: 'POST' })
    toast.add({ title: t('scalable.started'), icon: 'i-lucide-refresh-cw' })
    emit('changed')
  } catch (error) {
    const running = error instanceof FetchError && error.statusCode === 409
    toast.add({
      title: running ? t('scalable.running') : t('common.error'),
      color: running ? 'warning' : 'error',
    })
  } finally {
    busy.value = null
  }
}

const confirmOpen = ref(false)
async function complete(): Promise<void> {
  busy.value = 'complete'
  pasteError.value = null
  try {
    await apiFetch('/api/sources/scalable/complete', {
      method: 'POST',
      body: { url: pasted.value.trim() },
    })
    pending.value = null
    toast.add({ title: t('scalable.connected'), color: 'success' })
    emit('changed')
  } catch (error) {
    pasteError.value = reason(error)
  } finally {
    busy.value = null
  }
}

async function disconnect(): Promise<void> {
  busy.value = 'disconnect'
  try {
    await apiFetch(`/api/sources/${props.source!.id}`, { method: 'DELETE' })
    confirmOpen.value = false
    emit('changed')
  } finally {
    busy.value = null
  }
}
/** Broker logo when the owner added one (009). */
const { byInstitution } = await useAccountLogos()
</script>

<template>
  <UCard data-testid="scalable-card">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 font-semibold">
          <MerchantLogo name="Scalable Capital" :logo="byInstitution('scalable')" size="sm" />
          {{ t('scalable.title') }}
        </h2>
        <UBadge :color="badge.color" variant="subtle" data-testid="scalable-status">
          {{ badge.label }}
        </UBadge>
      </div>
    </template>

    <p class="mb-3 text-sm text-muted">{{ t('scalable.info') }}</p>
    <div v-if="source" class="mb-3 space-y-1 text-sm" data-testid="scalable-last-sync">
      <p>{{ lastSync }}</p>
      <p v-if="source.lastRun" class="text-muted">
        {{
          t('scalable.lastRun', {
            imported: source.lastRun.imported,
            skipped: source.lastRun.skipped,
          })
        }}
      </p>
      <p v-if="source.lastError" class="text-error">{{ source.lastError }}</p>
      <p class="text-xs text-muted" data-testid="scalable-daily">
        {{ source.dailySync ? t('scalable.dailyOn') : t('scalable.dailyOff') }}
      </p>
    </div>

    <div class="flex flex-wrap gap-2">
      <UButton
        v-if="!connected"
        icon="i-lucide-link"
        :loading="busy === 'connect'"
        :label="status === 'needs_reauth' ? t('scalable.reauth') : t('scalable.connect')"
        data-testid="scalable-connect"
        @click="connect"
      />
      <UButton
        v-else
        icon="i-lucide-refresh-cw"
        :loading="busy === 'sync'"
        :label="t('scalable.sync')"
        data-testid="scalable-sync"
        @click="sync"
      />
      <UButton
        v-if="source && status !== 'disabled' && status !== 'planned'"
        icon="i-lucide-unlink"
        variant="ghost"
        color="neutral"
        :label="t('scalable.disconnect')"
        data-testid="scalable-disconnect"
        @click="confirmOpen = true"
      />
    </div>

    <div
      v-if="pending"
      class="mt-4 space-y-3 rounded-lg border border-default p-4 text-sm"
      data-testid="scalable-paste"
    >
      <p class="font-medium">{{ t('scalable.paste.title') }}</p>
      <ol class="list-decimal space-y-3 pl-5">
        <li>
          <p>{{ t('scalable.paste.step1') }}</p>
          <UButton
            class="mt-2"
            icon="i-lucide-external-link"
            :label="t('scalable.paste.open')"
            :to="pending.authorizationUrl"
            target="_blank"
            external
            data-testid="scalable-paste-open"
          />
        </li>
        <li>{{ t('scalable.paste.step2') }}</li>
        <li>
          <p>{{ t('scalable.paste.step3') }}</p>
          <form class="mt-2 flex flex-col gap-2 sm:flex-row" @submit.prevent="complete">
            <UInput
              v-model="pasted"
              class="min-w-0 flex-1"
              :placeholder="t('scalable.paste.placeholder')"
              :aria-label="t('scalable.paste.placeholder')"
              data-testid="scalable-paste-input"
            />
            <UButton
              type="submit"
              :disabled="!pasted.trim()"
              :loading="busy === 'complete'"
              :label="t('scalable.paste.finish')"
              data-testid="scalable-paste-finish"
            />
          </form>
          <p v-if="pasteError" class="mt-2 text-error" data-testid="scalable-paste-error">
            {{ pasteError }}
          </p>
        </li>
      </ol>
      <UButton
        variant="ghost"
        color="neutral"
        size="sm"
        :label="t('common.cancel')"
        @click="pending = null"
      />
    </div>

    <UModal v-model:open="confirmOpen" :title="t('scalable.disconnect')">
      <template #body>
        <p class="text-sm">{{ t('scalable.disconnectConfirm') }}</p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            variant="ghost"
            color="neutral"
            :label="t('common.cancel')"
            @click="confirmOpen = false"
          />
          <UButton
            color="error"
            :loading="busy === 'disconnect'"
            :label="t('scalable.disconnect')"
            data-testid="scalable-disconnect-confirm"
            @click="disconnect"
          />
        </div>
      </template>
    </UModal>
  </UCard>
</template>
