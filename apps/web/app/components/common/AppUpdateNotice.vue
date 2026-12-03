<script setup lang="ts">
/**
 * New app version on the server (016 US2, FR-006): the installed app asks before switching,
 * so old code never keeps running unnoticed against a new server, and nothing reloads while
 * the owner types. Looks for a new version whenever the app comes to the front.
 */
const { t } = useI18n()
const pwa = useNuxtApp().$pwa as
  { needRefresh: boolean; updateServiceWorker: (reload?: boolean) => Promise<void> } | undefined
const updating = ref(false)

const visible = computed(() => !!pwa?.needRefresh)

async function reload(): Promise<void> {
  if (!pwa) return
  updating.value = true
  await pwa.updateServiceWorker(true)
}

function checkForUpdate(): void {
  if (document.visibilityState !== 'visible' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker
    .getRegistration()
    .then((registration) => registration?.update())
    .catch(() => undefined)
}

onMounted(() => document.addEventListener('visibilitychange', checkForUpdate))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', checkForUpdate))
</script>

<template>
  <div
    v-if="visible"
    role="status"
    class="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-inverted px-4 py-3 text-sm text-inverted shadow-lg"
    data-testid="app-update-notice"
  >
    <UIcon name="i-lucide-sparkles" class="size-5 shrink-0" />
    <span class="mr-auto">{{ t('appUpdate.available') }}</span>
    <UButton
      size="sm"
      color="primary"
      :loading="updating"
      :label="t('appUpdate.reload')"
      data-testid="app-update-reload"
      @click="reload"
    />
  </div>
</template>
