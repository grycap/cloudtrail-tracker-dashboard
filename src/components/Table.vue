<template>
  <VaCard
    ref="tableCard"
    class="full-height-card"
  >
    <VaCardContent>
      <div class="table-container">
        <div class="table-toolbar">
          <div class="search-group">
            <VaInput
              v-model="searchQuery"
              class="search-input"
              background="textInput"
              :placeholder="t('common.searchPlaceholder')"
              clearable
            />
            <slot name="search-extra" />
          </div>
          <label class="per-page-label">
            {{ t('table.show') }}
            <VaSelect
              v-model="perPage"
              :options="perPageOptions"
              text-by="label"
              value-by="value"
              class="page-select-inline"
            />
            {{ t('table.entries') }}
          </label>
        </div>
        <div
          class="table-body"
          :style="{ minHeight: `${visibleRowCount * 45 + 50}px` }"
        >
          <VaDataTable
            v-model:sort-by="sortBy"
            v-model:sorting-order="sortingOrder"
            :items="filteredItems"
            :columns="props.columns"
            :loading="props.loading"
            :disable-client-side-sorting="false"
            :per-page="effectivePerPage"
            :current-page="currentPage"
            hoverable
            striped
          >
            <template
              v-if="linkColumnKey && linkColumnKey !== 'eventName'"
              #[`cell(${linkColumnKey})`]="{ rowData }"
            >
              <a
                v-if="rowData.awsLink"
                :href="String(rowData.awsLink)"
                target="_blank"
                class="event-link"
              >
                {{ rowData[linkColumnKey] }}
              </a>
              <span v-else>
                {{ rowData[linkColumnKey] }}
              </span>
            </template>
            <template #cell(eventName)="{ rowData }">
              <slot
                name="cell-eventName"
                :row-data="rowData"
              >
                <a
                  v-if="props.enableEventLink"
                  :href="String(rowData.eventLink || '#')"
                  target="_blank"
                  class="event-link"
                  rel="noopener"
                >
                  {{ rowData.eventName }}
                </a>
                <span v-else>{{ rowData.eventName }}</span>
              </slot>
            </template>
            <template
              v-for="(_, name) in cellSlots"
              :key="name"
              #[name]="slotProps"
            >
              <slot
                :name="name"
                v-bind="slotProps"
              />
            </template>
          </VaDataTable>
        </div>
        <div class="pagination-footer">
          <VaPagination
            v-model="currentPage"
            :pages="pages"
            active-page-color="remarkPrimary"
            color="primary"
            size="small"
          />
        </div>
      </div>
    </VaCardContent>
  </VaCard>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, useSlots, ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

type TableColumn = { key: string; label: string; sortable?: boolean }
type TableRow = Record<string, unknown>
type PageSize = number | 'all'

const props = withDefaults(defineProps<{
  items: object[]
  columns: TableColumn[]
  loading?: boolean
  enableEventLink?: boolean
  linkColumnKey?: string
  filter?: string
}>(), {
  loading: false,
  enableEventLink: false,
  linkColumnKey: '',
  filter: '',
})

const emit = defineEmits<{
  'update:filter': [value: string]
}>()

const tableCard = ref<ComponentPublicInstance | null>(null)

const sortingOrder = ref<'asc' | 'desc' | null>(null)
const sortBy = ref('')
const perPage = ref<PageSize>(10)
const currentPage = ref(1)

const perPageOptions = computed(() => [
  ...[10, 25, 50, 100].map((value) => ({ label: String(value), value })),
  { label: t('table.all'), value: 'all' as const },
])

const searchQuery = computed({
  get: () => props.filter,
  set: (val: string) => emit('update:filter', val),
})

const linkColumnKey = computed(() => props.linkColumnKey ?? '')

const slots = useSlots()

const cellSlots = computed(() =>
  Object.fromEntries(
    Object.entries(slots).filter(
      ([name]) => name.startsWith('cell(') && name !== 'cell(eventName)',
    ),
  ),
)

const filteredItems = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const items = props.items as TableRow[]
  if (!query) return items
  return items.filter((item) =>
    Object.values(item).some((value) => String(value ?? '').toLowerCase().includes(query)),
  )
})

const effectivePerPage = computed(() =>
  perPage.value === 'all' ? Math.max(filteredItems.value.length, 1) : perPage.value,
)

const visibleRowCount = computed(() =>
  Math.min(
    Math.max(filteredItems.value.length - (currentPage.value - 1) * effectivePerPage.value, 0),
    effectivePerPage.value,
  ),
)

const pages = computed(() => {
  const count = Math.ceil(filteredItems.value.length / effectivePerPage.value)
  return count > 0 ? count : 1
})

const scrollToTable = () => {
  const el = tableCard.value?.$el as HTMLElement | undefined
  el?.scrollIntoView({ behavior: 'smooth', block: 'end' })
}

watch(currentPage, async () => {
  await nextTick()
  scrollToTable()
})

watch(perPage, () => { currentPage.value = 1 })
watch(pages, (newPages) => {
  if (currentPage.value > newPages) currentPage.value = newPages
})

defineExpose({ scrollToTable })
</script>

<style scoped>
.full-height-card {
  height: 100%;
  border-radius: 15px;
}

.search-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.search-input {
  width: 300px;
}

@media (max-width: 768px) {
  .search-group {
    width: 100%;
  }

  .search-input {
    width: 100%;
  }
}

.table-container :deep(.va-data-table),
.table-container :deep(.va-data-table table),
.table-container :deep(.va-data-table th),
.table-container :deep(.va-data-table td) {
  color: var(--va-plain-text) ;
}

.event-link {
  color: var(--va-widget-text);
  text-decoration: none;
  cursor: pointer;
}

.event-link:visited {
  color: var(--va-widget-text);
}

.pagination-footer {
  margin-top: 1rem;
  display: flex;
  justify-content: center;
}
</style>
