<script setup lang="ts">
import type { CategoryNode } from '@finance/shared'
import type { FetchError } from 'ofetch'
import Sortable from 'sortablejs'

/**
 * Category list of Einstellungen › Kategorien & Regeln: appearance, new and deleted
 * subcategories, and moving a subcategory to another main category (016 US5) by dragging
 * (mouse and finger) or with "Verschieben nach…" (keyboard). A moved subcategory takes the
 * colour and kind of its new main category; a kind change is confirmed first.
 */
const props = defineProps<{ tree: CategoryNode[] }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const toast = useToast()

const newSub = reactive<Record<string, string>>({})
const pending = ref<{ child: CategoryNode; target: CategoryNode } | null>(null)
const lists = ref<HTMLElement[]>([])
let sortables: Sortable[] = []

function fail(cause: unknown): void {
  toast.add({
    title: (cause as FetchError).data?.statusMessage ?? t('forms.failed'),
    color: 'error',
  })
}

async function addSub(parentId: string, kind: string): Promise<void> {
  const name = newSub[parentId]?.trim()
  if (!name) return
  try {
    await apiFetch('/api/categories', { method: 'POST', body: { parentId, name, kind } })
    newSub[parentId] = ''
    emit('changed')
  } catch (cause) {
    fail(cause)
  }
}

async function removeCategory(id: string): Promise<void> {
  try {
    await apiFetch(`/api/categories/${id}`, { method: 'DELETE' })
    emit('changed')
  } catch (cause) {
    fail(cause)
  }
}

/** Icon/color change (003 US3); every view reads the same category tree. */
async function setAppearance(id: string, patch: { icon?: string; color?: string }): Promise<void> {
  await apiFetch(`/api/categories/${id}`, { method: 'PATCH', body: patch })
  emit('changed')
}

/** Asks first when the kind changes (income ↔ expense), else moves at once. */
function requestMove(child: CategoryNode, targetId: string): void {
  const target = props.tree.find((main) => main.id === targetId)
  if (!target || target.id === child.parentId) return
  if (target.kind !== child.kind) {
    pending.value = { child, target }
    return
  }
  void move(child, target)
}

async function move(child: CategoryNode, target: CategoryNode): Promise<void> {
  pending.value = null
  try {
    await apiFetch(`/api/categories/${child.id}/move`, {
      method: 'POST',
      body: { parentId: target.id },
    })
    toast.add({
      title: t('categories.moved', { name: child.name, target: target.name }),
      color: 'success',
    })
    emit('changed')
  } catch (cause) {
    fail(cause)
  }
}

const moveTargets = (child: CategoryNode) => [
  [{ type: 'label' as const, label: t('categories.moveTo') }],
  props.tree
    .filter((main) => main.id !== child.parentId)
    .map((main) => ({
      label: main.name,
      icon: `i-lucide-${main.icon}`,
      onSelect: () => requestMove(child, main.id),
    })),
]

function findChild(id: string | undefined): CategoryNode | undefined {
  return props.tree.flatMap((main) => main.children).find((child) => child.id === id)
}

/** Drag between the subcategory lists; Vue keeps the DOM, so a drop is undone before moving. */
function setupSortables(): void {
  sortables.forEach((sortable) => sortable.destroy())
  sortables = lists.value.map((list) =>
    Sortable.create(list, {
      group: 'subcategories',
      sort: false,
      handle: '[data-drag-handle]',
      draggable: '[data-subcategory]',
      animation: 150,
      // Same pointer-based dragging for mouse and finger (no native drag and drop).
      forceFallback: true,
      fallbackOnBody: true,
      onAdd(event) {
        const { item, from, oldIndex } = event
        from.insertBefore(item, from.children[oldIndex ?? 0] ?? null)
        const child = findChild(item.dataset.id)
        const targetId = (event.to as HTMLElement).dataset.parentId
        if (child && targetId) requestMove(child, targetId)
      },
    }),
  )
}

onMounted(setupSortables)
watch(
  () => props.tree,
  () => nextTick(setupSortables),
)
onBeforeUnmount(() => sortables.forEach((sortable) => sortable.destroy()))
</script>

<template>
  <ul class="text-sm" data-testid="category-tree">
    <!-- Subtle divider between main categories (016 US5), none after the last. -->
    <li
      v-for="main in tree"
      :key="main.id"
      class="border-b border-accented py-3 first:pt-0 last:border-b-0 last:pb-0"
      data-testid="category-group"
    >
      <div class="flex items-center gap-2 font-medium">
        <CategoryAppearancePicker :node="main" @change="(p) => setAppearance(main.id, p)" />
        {{ main.name }}
      </div>
      <ul
        ref="lists"
        class="ml-4 mt-1 min-h-2 space-y-1"
        :data-parent-id="main.id"
        data-testid="subcategory-list"
      >
        <li
          v-for="child in main.children"
          :key="child.id"
          class="flex items-center justify-between gap-2"
          data-subcategory
          :data-id="child.id"
        >
          <span class="flex min-w-0 items-center gap-2">
            <UIcon
              name="i-lucide-grip-vertical"
              class="size-4 shrink-0 cursor-grab touch-none text-dimmed"
              data-drag-handle
              :aria-hidden="true"
            />
            <CategoryAppearancePicker
              :node="child"
              :parent-color="main.color"
              @change="(p) => setAppearance(child.id, p)"
            />
            <span class="truncate">{{ child.name }}</span>
          </span>
          <span class="flex items-center">
            <UDropdownMenu :items="moveTargets(child)">
              <UButton
                icon="i-lucide-folder-input"
                size="xs"
                variant="ghost"
                color="neutral"
                :aria-label="t('categories.moveTo')"
                data-testid="category-move"
              />
            </UDropdownMenu>
            <UButton
              v-if="!child.isDefault"
              icon="i-lucide-trash-2"
              size="xs"
              variant="ghost"
              color="neutral"
              :aria-label="t('common.delete')"
              @click="removeCategory(child.id)"
            />
          </span>
        </li>
      </ul>
      <form class="ml-4 mt-1 flex gap-2" @submit.prevent="addSub(main.id, main.kind)">
        <UInput
          v-model="newSub[main.id]"
          size="xs"
          :placeholder="t('categories.newSub')"
          class="flex-1"
        />
        <UButton type="submit" size="xs" icon="i-lucide-plus" :aria-label="t('categories.add')" />
      </form>
    </li>
  </ul>

  <UModal
    :open="!!pending"
    :title="t('categories.kindChangeTitle')"
    @update:open="(open) => !open && (pending = null)"
  >
    <template #body>
      <p v-if="pending" class="text-sm" data-testid="category-kind-change">
        {{
          t('categories.kindChange', {
            name: pending.child.name,
            target: pending.target.name,
            kind: t(`categories.kinds.${pending.target.kind}`),
          })
        }}
      </p>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          variant="ghost"
          color="neutral"
          :label="t('common.cancel')"
          @click="pending = null"
        />
        <UButton
          :label="t('categories.moveConfirm')"
          data-testid="category-move-confirm"
          @click="pending && move(pending.child, pending.target)"
        />
      </div>
    </template>
  </UModal>
</template>
