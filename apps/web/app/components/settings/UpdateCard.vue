<script setup lang="ts">
import type { UpdateInfo } from '@finance/shared'

/**
 * Über die App › Updates (016 US3): running and newest published version, last check, link to
 * the changes, "Jetzt prüfen" and the switch for the daily check. Updating stays the owner's
 * step on the server (runbook); the app never updates itself.
 */
const props = defineProps<{ update: UpdateInfo }>()
const emit = defineEmits<{ changed: [update: UpdateInfo] }>()
const { t } = useI18n()
const { settings, update: updateSettings } = useSettings()
const checking = ref(false)

const state = computed(() => props.update)
const statusLabel = computed(() => t(`updateCheck.status.${state.value.status}`))
const statusColor = computed(() =>
  state.value.status === 'available'
    ? 'primary'
    : state.value.status === 'current'
      ? 'success'
      : 'neutral',
)
const releaseLink = computed(() =>
  state.value.latest ? externalLink(state.value.latest.url) : null,
)

async function checkNow(): Promise<void> {
  checking.value = true
  try {
    emit('changed', await apiFetch<UpdateInfo>('/api/about/update-check', { method: 'POST' }))
  } catch {
    useToast().add({ title: t('common.error'), color: 'error' })
  } finally {
    checking.value = false
  }
}

async function toggle(on: boolean): Promise<void> {
  await updateSettings({ updateCheck: on })
  emit(
    'changed',
    await apiFetch<{ update: UpdateInfo }>('/api/about').then((about) => about.update),
  )
}
</script>

<template>
  <UCard data-testid="update-card">
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">{{ t('updateCheck.title') }}</h2>
        <UBadge :color="statusColor" variant="subtle" data-testid="update-status">
          {{ statusLabel }}
        </UBadge>
      </div>
    </template>
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt class="text-muted">{{ t('updateCheck.running') }}</dt>
      <dd data-testid="update-running">{{ state.running }}</dd>
      <template v-if="state.latest">
        <dt class="text-muted">{{ t('updateCheck.latest') }}</dt>
        <dd data-testid="update-latest">
          {{ state.latest.version }}
          <span class="text-muted">
            ({{ t('updateCheck.published', { date: formatDateTime(state.latest.publishedAt) }) }})
          </span>
          <ULink
            v-if="releaseLink"
            v-bind="releaseLink"
            class="ml-2 text-primary"
            data-testid="update-release-link"
          >
            {{ t('updateCheck.whatsNew') }}
          </ULink>
        </dd>
      </template>
      <template v-if="state.status !== 'off'">
        <dt class="text-muted">{{ t('updateCheck.lastCheck') }}</dt>
        <dd data-testid="update-last-check">
          {{ state.lastSuccessAt ? formatDateTime(state.lastSuccessAt) : t('updateCheck.never') }}
        </dd>
      </template>
    </dl>
    <p v-if="state.status === 'available'" class="mt-3 text-sm" data-testid="update-available-note">
      {{ t('updateCheck.howTo') }}
    </p>
    <p v-if="state.failed" class="mt-3 text-sm text-muted" data-testid="update-failed">
      {{
        state.lastSuccessAt
          ? t('updateCheck.failedSince', { date: formatDateTime(state.lastSuccessAt) })
          : t('updateCheck.failed')
      }}
    </p>
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
      <USwitch
        :model-value="settings.updateCheck"
        :label="t('updateCheck.toggle')"
        data-testid="update-toggle"
        @update:model-value="toggle($event)"
      />
      <UButton
        v-if="state.status !== 'off'"
        icon="i-lucide-refresh-cw"
        color="neutral"
        variant="soft"
        :loading="checking"
        :label="t('updateCheck.checkNow')"
        data-testid="update-check-now"
        @click="checkNow"
      />
    </div>
  </UCard>
</template>
