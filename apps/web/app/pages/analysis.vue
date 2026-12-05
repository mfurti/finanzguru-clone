<script setup lang="ts">
import type { SectionNavItem } from '~/components/common/SectionNav.vue'

/**
 * Analyse section for the bank accounts (018 US1): side navigation like Investments; the
 * account filter and range stay in the address when switching views. Views are added by
 * their user stories.
 */
const { t } = useI18n()
const route = useRoute()

const VIEWS = [
  ['overview', '/analysis'],
  ['flow', '/analysis/flow'],
  ['forecast', '/analysis/forecast'],
  ['contracts', '/analysis/contracts'],
  ['counterparties', '/analysis/counterparties'],
  ['interest', '/analysis/interest'],
] as const

const keep = computed(() => {
  const query: Record<string, string> = {}
  for (const name of ['accounts', 'range']) {
    const value = route.query[name]
    if (typeof value === 'string' && value) query[name] = value
  }
  return query
})

const items = computed<SectionNavItem[]>(() =>
  VIEWS.map(([key, path]) => ({
    key,
    label: t(`accountAnalysis.views.${key}`),
    to: { path, query: keep.value },
    active:
      path === '/analysis'
        ? !VIEWS.some(([, other]) => other !== '/analysis' && route.path.startsWith(other))
        : route.path.startsWith(path),
  })),
)
</script>

<template>
  <SectionNav :items="items" :label="t('nav.analysis')" data-testid="analysis-nav">
    <NuxtPage />
  </SectionNav>
</template>
