<script setup lang="ts">
import type { AboutDto } from '@finance/shared'

/**
 * Small app-wide hint when a newer version is published (016 US3, FR-013). Dismissing hides it
 * for this version only; a later version shows it again. Loaded on the client only.
 */
const { t } = useI18n()
const route = useRoute()
const { update } = useSettings()
const { data, refresh } = useApi<AboutDto>('/api/about', {
  key: 'update-hint',
  server: false,
  lazy: true,
})
const info = computed(() => data.value?.update)
const visible = computed(
  () =>
    route.path !== '/settings/about' &&
    info.value?.status === 'available' &&
    !info.value.hintDismissed &&
    !!info.value.latest,
)

async function dismiss(): Promise<void> {
  const version = info.value?.latest?.version
  if (!version) return
  await update({ updateHintDismissed: version })
  await refresh()
}
</script>

<template>
  <UAlert
    v-if="visible"
    class="mb-4"
    color="primary"
    variant="subtle"
    icon="i-lucide-arrow-up-circle"
    :title="t('updateCheck.hint', { version: info?.latest?.version })"
    :actions="[{ label: t('updateCheck.details'), to: '/settings/about', variant: 'soft' }]"
    :close="{ 'aria-label': t('updateCheck.dismiss') }"
    data-testid="update-hint"
    @update:open="dismiss"
  />
</template>
