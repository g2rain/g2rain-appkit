<template>
  <el-config-provider :locale="elementLocale">
    <div ref="rootRef" class="g2-aqf" :class="rootClasses" :style="rootStyle">
      <div ref="panelRef" class="g2-aqf__panel">
        <el-form
          :model="model"
          :inline="true"
          class="g2-aqf__form"
          label-position="left"
        >
          <div ref="fieldsRef" class="g2-aqf__fields">
            <AdaptiveQueryField
              v-for="field in fields"
              :key="field.key"
              :field="field"
              :model="queryModel"
              :loaded-options="loadedOptions"
              @options-loaded="(key, options) => emit('options-loaded', key, options)"
            />
            <slot />
            <el-form-item v-if="showBaseTimeFields" :label="t('G2_QF_CREATE_TIME', '创建时间')">
              <el-date-picker
                v-model="createTimeRange"
                type="datetimerange"
                :range-separator="t('G2_LBL_RANGE_TO', '至')"
                :start-placeholder="t('G2_PH_TIME_START', '开始时间')"
                :end-placeholder="t('G2_PH_TIME_END', '结束时间')"
                format="YYYY-MM-DD HH:mm:ss"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 400px"
                clearable
              />
            </el-form-item>
            <el-form-item v-if="showBaseTimeFields" :label="t('G2_QF_UPDATE_TIME', '更新时间')">
              <el-date-picker
                v-model="updateTimeRange"
                type="datetimerange"
                :range-separator="t('G2_LBL_RANGE_TO', '至')"
                :start-placeholder="t('G2_PH_TIME_START', '开始时间')"
                :end-placeholder="t('G2_PH_TIME_END', '结束时间')"
                format="YYYY-MM-DD HH:mm:ss"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 400px"
                clearable
              />
            </el-form-item>
            <el-form-item v-show="false" class="g2-aqf__hidden-item">
              <el-input :model-value="sortsString" readonly />
            </el-form-item>

            <!-- 操作按钮放进 fields 网格：折叠态占 1 列（与字段列等宽），展开态独占一行 -->
            <div
              v-if="showAll"
              class="g2-aqf__actions g2-aqf__actions--all"
            >
              <el-button @click="handleReset">{{ t('G2_QF_RESET', '重置') }}</el-button>
              <el-button type="primary" @click="handleSearch">{{ t('G2_QF_SEARCH', '查询') }}</el-button>
            </div>
            <div
              v-else-if="isMore"
              class="g2-aqf__actions g2-aqf__actions--expanded"
            >
              <el-button @click="handleReset">{{ t('G2_QF_RESET', '重置') }}</el-button>
              <el-button type="primary" @click="handleExpandedSearch">{{ t('G2_QF_SEARCH', '查询') }}</el-button>
              <el-button @click.stop="setMore(false)">{{ t('G2_QF_COLLAPSE', '收起高级查询') }}</el-button>
            </div>
            <div v-else class="g2-aqf__actions g2-aqf__actions--collapsed">
              <el-button type="primary" @click="handleSearch">{{ t('G2_QF_SEARCH', '查询') }}</el-button>
              <el-button v-if="hasMoreFields" @click.stop="setMore(true)">{{ t('G2_QF_ADVANCED', '高级查询') }}</el-button>
            </div>
          </div>
        </el-form>
      </div>

      <div v-if="!isMore && selectedItems.length" class="g2-aqf__selected-bar">
        <span class="g2-aqf__selected-label">{{ t('G2_QF_SELECTED', '已选条件：') }}</span>
        <div class="g2-aqf__selected-tags">
          <el-tag
            v-for="item in selectedItems"
            :key="`${item.key}-${item.value}`"
            size="small"
            closable
            class="g2-aqf__selected-tag"
            @close="handleRemoveSelected(item)"
          >
            {{ item.label }}：{{ item.value }}
          </el-tag>
        </div>
        <el-button
          type="primary"
          link
          class="g2-aqf__selected-clear"
          @click="handleReset"
        >
          {{ t('G2_QF_CLEAR_SELECTED', '清除已选') }}
        </el-button>
      </div>
    </div>
  </el-config-provider>
</template>

<script setup lang="ts">
import {
  computed,
  isReactive,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  watch,
} from 'vue'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import zhTw from 'element-plus/es/locale/lang/zh-tw'
import en from 'element-plus/es/locale/lang/en'
import AdaptiveQueryField from './AdaptiveQueryField.vue'
import type { QueryFormData } from '../query-form/types'
import type { TableSortChange } from '../query-form/types'
import { useG2rainUi } from '../context'
import type {
  AdaptiveQueryFieldSchema,
  AdaptiveQueryOption,
  AdaptiveQuerySelectedItem,
} from './types'

interface Props {
  showAll?: boolean
  zIndex?: number
  selectedItems?: AdaptiveQuerySelectedItem[]
  fields?: AdaptiveQueryFieldSchema[]
  queryModel?: Record<string, unknown>
  /** loadOptions 异步选项缓存（由 ListPage 持有，供已选条件反查名称） */
  loadedOptions?: Record<string, AdaptiveQueryOption[]>
  /**
   * 是否展示基础时间查询字段（创建时间 / 更新时间）。
   * 默认 false：业务列表页通常不按基础时间筛；需要时外部传参开启。
   * 字段值仍保留在 model（QueryFormData）中，开启后可正常查询、重置、生成已选条件。
   */
  showBaseTimeFields?: boolean
}
interface LayoutState {
  more: boolean
  all: boolean
}
interface Emits {
  (e: 'search'): void
  (e: 'reset'): void
  (e: 'change-more', value: boolean): void
  (e: 'change', value: LayoutState): void
  (e: 'remove-selected', item: AdaptiveQuerySelectedItem): void
  (e: 'options-loaded', key: string, options: AdaptiveQueryOption[]): void
}

const props = withDefaults(defineProps<Props>(), {
  showAll: false,
  zIndex: 20,
  selectedItems: () => [],
  fields: () => [],
  queryModel: () => ({}),
  loadedOptions: () => ({}),
  showBaseTimeFields: false,
})
const model = defineModel<QueryFormData>({ required: true })
const emit = defineEmits<Emits>()

const ui = useG2rainUi()
const t = ui.translate

const rootRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const fieldsRef = ref<HTMLElement | null>(null)
const isMore = ref(false)
const collapsedColumnCount = ref(2)
const expandedColumnCount = ref(2)
const fieldCount = ref(0)
const stableHeight = ref(0)
const lastChangeState = ref('')
let resizeObserver: ResizeObserver | null = null
let resizeTimer: number | null = null

/** Element Plus 内置文案随注入的 locale 走，未注入时按浏览器语言 */
const elementLocale = computed(() => {
  const current = (ui.locale?.() ?? navigator.language ?? 'zh-CN').toLowerCase()
  const [lang, region] = current.split('-')
  if (lang === 'zh') return ['tw', 'hk', 'mo'].includes(region ?? '') ? zhTw : zhCn
  return lang === 'en' ? en : zhCn
})

const showAll = computed(() => props.showAll)
const selectedItems = computed(() => props.selectedItems)
const fields = computed(() => props.fields)
const queryModel = computed(() => props.queryModel)
const hasMoreFields = computed(
  () => !props.showAll && fieldCount.value > collapsedColumnCount.value,
)
const rootClasses = computed(() => [
  `is-collapsed-${collapsedColumnCount.value}`,
  `is-expanded-${expandedColumnCount.value}`,
  { 'is-more': isMore.value, 'is-show-all': props.showAll },
])
const rootStyle = computed(() => ({
  '--g2-aqf-z-index': String(props.zIndex),
  '--g2-aqf-stable-height': `${stableHeight.value}px`,
}))

function updateField<K extends keyof QueryFormData>(key: K, value: QueryFormData[K]) {
  const current = model.value ?? {}
  if (isReactive(current)) {
    ;(current as QueryFormData)[key] = value
    return
  }
  model.value = { ...current, [key]: value }
}

function clearBaseFields() {
  const current = model.value
  if (current && isReactive(current)) {
    current.id = undefined
    current.createTime = undefined
    current.updateTime = undefined
    current.sorts = undefined
    return
  }
  model.value = {}
}

function useTimeRange(field: 'createTime' | 'updateTime') {
  return computed<[string, string] | null>({
    get: () => {
      const value = model.value?.[field]
      return value?.length === 2 ? ([value[0], value[1]] as [string, string]) : null
    },
    set: (value: [string, string] | null) =>
      updateField(field, value ? ([...value] as unknown as [string, string]) : undefined),
  })
}

const createTimeRange = useTimeRange('createTime')
const updateTimeRange = useTimeRange('updateTime')
const sortsString = computed(() => model.value?.sorts?.join('; ') || '')

function resolveColumnCount(width: number) {
  // expanded = collapsed + 1：折叠态最后一列是操作按钮格，
  // 展开态该列让给字段，保证两种状态下字段列宽一致
  if (width >= 1520) return { collapsed: 4, expanded: 5 }
  if (width >= 1200) return { collapsed: 3, expanded: 4 }
  return { collapsed: 2, expanded: 3 }
}

function emitChange() {
  const state = { more: props.showAll ? false : isMore.value, all: props.showAll || isMore.value }
  const cache = JSON.stringify({
    ...state,
    collapsedColumnCount: collapsedColumnCount.value,
    expandedColumnCount: expandedColumnCount.value,
  })
  if (lastChangeState.value === cache) return
  lastChangeState.value = cache
  emit('change', state)
}

async function updateFieldCount() {
  await nextTick()
  fieldCount.value =
    fieldsRef.value?.querySelectorAll(
      ':scope > .el-form-item:not(.g2-aqf__hidden-item)',
    ).length ?? 0
}

function updateStableHeight() {
  if (isMore.value) return
  stableHeight.value = rootRef.value?.offsetHeight || panelRef.value?.offsetHeight || 32
}

const syncLabelTitles = () => {
  nextTick(() => {
    rootRef.value?.querySelectorAll('.el-form-item__label').forEach((el) => {
      const text = el.textContent?.trim()
      if (text && !el.hasAttribute('title')) {
        el.setAttribute('title', text)
      }
    })
  })
}

function updateLayoutByWidth(width: number) {
  const { collapsed, expanded } = resolveColumnCount(width)
  collapsedColumnCount.value = collapsed
  expandedColumnCount.value = expanded
  if (fieldCount.value <= collapsed && isMore.value) setMore(false)
  emitChange()
}

function setMore(value: boolean) {
  if (props.showAll || isMore.value === value) return
  if (value) {
    updateStableHeight()
  }
  isMore.value = value
  emit('change-more', value)
  emitChange()
}

function handleResize(width: number) {
  if (resizeTimer) window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => updateLayoutByWidth(width), 100)
}

function handleSearch() {
  emit('search')
}
function handleExpandedSearch() {
  emit('search')
  setMore(false)
}
function handleReset() {
  clearBaseFields()
  emit('reset')
}
function handleRemoveSelected(item: AdaptiveQuerySelectedItem) {
  emit('remove-selected', item)
}

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (!target || !isMore.value || props.showAll) return
  if (target.closest('.el-popper') || rootRef.value?.contains(target)) return
  setMore(false)
}

function updateSorts(sortParams: Record<string, string>) {
  const sorts = Object.entries(sortParams)
    .filter(([key, value]) => key && value)
    .map(([key, value]) => `${key},${value.toLowerCase() === 'desc' ? 'desc' : 'asc'}`)
  updateField('sorts', sorts.length ? sorts : undefined)
}

function updateSortFromTable(sort: TableSortChange) {
  if (!sort?.prop || !sort?.order) {
    updateField('sorts', undefined)
    return
  }
  updateField('sorts', [`${sort.prop},${sort.order === 'descending' ? 'desc' : 'asc'}`])
}

onMounted(() => {
  updateFieldCount()
  updateStableHeight()
  syncLabelTitles()
  document.addEventListener('click', handleDocumentClick)
  if (!rootRef.value) return
  updateLayoutByWidth(rootRef.value.offsetWidth)
  if (!window.ResizeObserver) return
  resizeObserver = new ResizeObserver((entries) =>
    handleResize(entries[0]?.contentRect.width ?? rootRef.value?.offsetWidth ?? 0),
  )
  resizeObserver.observe(rootRef.value)
})

onUpdated(() => {
  updateFieldCount()
  updateStableHeight()
  syncLabelTitles()
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  document.removeEventListener('click', handleDocumentClick)
  if (resizeTimer) window.clearTimeout(resizeTimer)
})
watch(
  () => props.showAll,
  (showAll) => {
    if (showAll && isMore.value) {
      isMore.value = false
      emit('change-more', false)
    }
    emitChange()
  },
)

defineExpose({
  updateSorts,
  updateSortFromTable,
  reset: handleReset,
  openMore: () => setMore(true),
  closeMore: () => setMore(false),
})
</script>

<style scoped>
.g2-aqf {
  position: relative;
  min-height: 32px;
  --g2-aqf-field-gap: 12px;
}
.g2-aqf.is-more:not(.is-show-all) {
  min-height: var(--g2-aqf-stable-height, 32px);
}
.g2-aqf__panel {
  box-sizing: border-box;
  width: 100%;
  padding: 12px 12px 10px;
  border-radius: var(--g2-border-radius-base);
  background-color: var(--g2-bg-container);
}
.g2-aqf.is-more:not(.is-show-all) .g2-aqf__panel {
  position: absolute;
  top: 0;
  left: 0;
  z-index: var(--g2-aqf-z-index);
  padding: 12px 12px 10px;
  border-radius: var(--g2-border-radius-base);
  background-color: var(--g2-bg-container);
  box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
}
.g2-aqf__form {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 0;
}
.g2-aqf.is-more .g2-aqf__form,
.g2-aqf.is-show-all .g2-aqf__form {
  display: block;
}
.g2-aqf__fields {
  display: grid;
  flex: 1;
  min-width: 0;
  column-gap: var(--g2-aqf-field-gap);
}
/* 折叠态：N 个可见字段 + 1 个操作按钮格 = N+1 列，与展开态每行字段数一致，
   保证展开/收起时字段列宽不变 */
.g2-aqf.is-collapsed-2:not(.is-more):not(.is-show-all) .g2-aqf__fields {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.g2-aqf.is-collapsed-3:not(.is-more):not(.is-show-all) .g2-aqf__fields {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.g2-aqf.is-collapsed-4:not(.is-more):not(.is-show-all) .g2-aqf__fields {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
.g2-aqf.is-expanded-2.is-more .g2-aqf__fields,
.g2-aqf.is-expanded-2.is-show-all .g2-aqf__fields {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.g2-aqf.is-expanded-3.is-more .g2-aqf__fields,
.g2-aqf.is-expanded-3.is-show-all .g2-aqf__fields {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.g2-aqf.is-expanded-4.is-more .g2-aqf__fields,
.g2-aqf.is-expanded-4.is-show-all .g2-aqf__fields {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.g2-aqf.is-expanded-5.is-more .g2-aqf__fields,
.g2-aqf.is-expanded-5.is-show-all .g2-aqf__fields {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
.g2-aqf:not(.is-more):not(.is-show-all).is-collapsed-2
  .g2-aqf__fields
  > :deep(.el-form-item:nth-of-type(n + 3)),
.g2-aqf:not(.is-more):not(.is-show-all).is-collapsed-3
  .g2-aqf__fields
  > :deep(.el-form-item:nth-of-type(n + 4)),
.g2-aqf:not(.is-more):not(.is-show-all).is-collapsed-4
  .g2-aqf__fields
  > :deep(.el-form-item:nth-of-type(n + 5)) {
  display: none;
}
.g2-aqf__fields > :deep(.el-form-item) {
  display: flex;
  align-items: center;
  min-width: 0;
  margin-right: 0;
  margin-bottom: 12px;
}
.g2-aqf__fields :deep(.el-form-item__label) {
  display: block;
  box-sizing: border-box;
  flex: 0 0 88px;
  width: 88px;
  min-width: 88px;
  padding-right: 8px;
  text-align: left;
  justify-content: flex-start;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.g2-aqf__fields :deep(.el-form-item__content) {
  flex: 1;
  min-width: 0;
}
.g2-aqf__fields :deep(.el-input),
.g2-aqf__fields :deep(.el-select),
.g2-aqf__fields :deep(.el-date-editor) {
  width: 100% !important;
}
.g2-aqf:not(.is-more):not(.is-show-all)
  .g2-aqf__fields
  > :deep(.el-form-item) {
  margin-bottom: 0;
}
.g2-aqf__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  white-space: nowrap;
}
/* 展开态/全量态：操作按钮独占网格一行，靠右对齐 */
.g2-aqf.is-more .g2-aqf__actions--expanded,
.g2-aqf.is-show-all .g2-aqf__actions--all {
  grid-column: 1 / -1;
}
.g2-aqf__actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.g2-aqf__actions--collapsed {
  flex-shrink: 0;
}
/* 折叠态操作格固定占网格最后一列：查询字段不满一行时「查询」按钮右对齐，
   而不是紧跟在最后一个字段后面（grid 自动布局会把它排进紧邻的空列） */
.g2-aqf:not(.is-more):not(.is-show-all) .g2-aqf__actions--collapsed {
  grid-column: -2 / -1;
}
.g2-aqf__selected-bar {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 32px;
  margin-bottom: 8px;
  padding: 4px 12px;
  background-color: var(--g2-bg-container);
  border: 1px solid var(--g2-border-color-light);
  border-radius: var(--g2-border-radius-base);
}
.g2-aqf__selected-label {
  flex-shrink: 0;
  color: var(--g2-text-regular);
  font-size: var(--g2-font-size-sm);
  line-height: 20px;
}
/* 标签独立换行区：左侧 label / 右侧清除按钮位置固定 */
.g2-aqf__selected-tags {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-width: 0;
}
.g2-aqf__selected-tag {
  flex-shrink: 0;
}
.g2-aqf__selected-clear {
  flex-shrink: 0;
  height: 20px;
  padding: 0;
  font-size: var(--g2-font-size-sm);
  line-height: 20px;
}
.g2-aqf__actions--expanded,
.g2-aqf__actions--all {
  padding-bottom: 12px;
}
.g2-aqf :deep(.el-date-editor.el-input__wrapper) {
  max-width: 100%;
}
</style>
