<script setup lang="ts">
/**
 * Former Budget › Budgets (003 US4). Since 018 US5 the budgets live in Budget › Kategorien &
 * Budgets; old links and bookmarks open it with the same period.
 */
const route = useRoute()
await navigateTo({ path: '/budget', query: route.query }, { replace: true })
</script>

<template>
  <div />
</template>
