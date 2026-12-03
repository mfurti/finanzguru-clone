<script setup lang="ts">
/**
 * Connection lost while the app is open (016 US2): a clear notice with "Erneut versuchen".
 * Pages opened without connection get the static offline page from the service worker.
 */
const { t } = useI18n()
const offline = ref(false)

function update(): void {
  offline.value = !navigator.onLine
}

onMounted(() => {
  update()
  window.addEventListener('online', update)
  window.addEventListener('offline', update)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', update)
  window.removeEventListener('offline', update)
})
</script>

<template>
  <div
    v-if="offline"
    role="alert"
    class="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-error px-4 py-2 text-sm text-inverted"
    data-testid="offline-notice"
  >
    <span>{{ t('offline.notice') }}</span>
    <UButton
      size="xs"
      color="neutral"
      variant="solid"
      :label="t('offline.retry')"
      @click="reloadNuxtApp()"
    />
  </div>
</template>
