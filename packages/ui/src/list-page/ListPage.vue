<template>
  <div ref="rootRef" class="g2-list-page">
    <!-- 无业务查询字段且基础时间字段也未开启时，整个查询卡不渲染（页面自定义查询区的场景） -->
    <div v-if="hasSearchArea" ref="searchRef" class="g2-list-page__search">
      <AdaptiveQueryForm
        ref="queryFormRef"
        v-model="baseQueryForm"
        :fields="queryFields"
        :query-model="queryForm"
        :selected-items="selectedQueryItems"
        :show-base-time-fields="showBaseTimeFields"
        :loaded-options="loadedOptions"
        @search="handleSearch"
        @reset="handleReset"
        @remove-selected="handleRemoveSelected"
        @options-loaded="handleOptionsLoaded"
      />
    </div>

    <!-- 工具栏：tools schema 驱动，超出上限折叠进「更多」；#header 插槽可完全自定义 -->
    <div v-if="hasToolbar" ref="headerRef" class="g2-list-page__header">
      <slot name="header">
        <template v-for="tool in primaryTools" :key="tool.label">
          <el-button
            :type="tool.type || 'primary'"
            :disabled="tool.disabled"
            @click="runAction(tool, rowStub)"
            >{{ tool.label }}</el-button
          >
        </template>
        <el-dropdown
          v-if="overflowTools.length > 0"
          trigger="hover"
          class="g2-list-page__tool-more"
          @command="(command: ListPageAction) => runAction(command, rowStub)"
        >
          <el-button>
            {{ t('G2_LIST_MORE', '更多') }}
            <el-icon class="g2-list-page__action-more-icon"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="tool in overflowTools"
                :key="tool.label"
                :command="tool"
                :disabled="tool.disabled"
                >{{ tool.label }}</el-dropdown-item
              >
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </slot>
      <!-- 未声明操作列时，多列排序入口退到工具栏右侧，保证始终可见。
           此处在 SortableTable 之外，拿不到排序上下文，需经 tableRef 打开弹窗 -->
      <SortManagerButton
        v-if="!hasActionColumn"
        class="g2-list-page__sort-manager"
        @click="tableRef?.openSortConfig()"
      />
    </div>

    <div class="g2-list-page__main">
      <div ref="tableBoxRef" v-loading="loading" class="g2-list-page__table">
        <SortableTable
          ref="tableRef"
          :data="tableData"
          border
          stripe
          style="width: 100%"
          :max-height="tableData.length > 0 ? tableMaxHeight : undefined"
          :empty-text="emptyText"
          :enable-multi-sort="true"
          @sort-change="handleSortChange"
          @selection-change="handleSelectionChange"
        >
          <el-table-column v-if="$slots.expand" type="expand">
            <template #default="{ row }">
              <slot name="expand" :row="row" />
            </template>
          </el-table-column>
          <el-table-column
            v-if="selectable"
            type="selection"
            width="44"
            align="center"
            :selectable="rowSelectable"
          />
          <el-table-column
            v-if="showIndex"
            type="index"
            :label="t('G2_LIST_INDEX', '序号')"
            width="60"
            align="center"
            :index="indexMethod"
          />
          <!-- 排序由后端完成：用 custom 只触发 sort-change，避免 el-table 重排当前页 -->
          <template v-for="column in dataColumns" :key="column.key">
            <TableColumn
              :prop="column.key"
              :label="column.label"
              :min-width="column.width ?? 180"
              :fixed="column.fixed"
              :sortable="column.sortable ? 'custom' : false"
              :show-overflow-tooltip="getTooltipOptions(column)"
            >
              <template #default="{ row }">
                <slot
                  v-if="$slots[getCellSlotName(column)]"
                  :name="getCellSlotName(column)"
                  :row="row"
                />
                <template v-else>{{
                  column.formatter
                    ? column.formatter(row)
                    : displayValue(row, column.key)
                }}</template>
              </template>
            </TableColumn>
          </template>

          <el-table-column
            v-if="hasActionColumn"
            :label="actionColumnLabel"
            :width="actionColumnWidth"
            :fixed="actionColumnFixed"
            class-name="g2-list-page__actions"
          >
            <template #header>
              <div class="g2-list-page__action-header">
                <span>{{ actionColumnLabel }}</span>
                <SortManagerButton />
              </div>
            </template>
            <template #default="{ row }">
              <!-- 操作列整体插槽：完全自定义时使用 -->
              <slot name="actions" :row="row">
                <template
                  v-for="action in primaryActions(row)"
                  :key="action.label"
                >
                  <el-button
                    :type="action.type || 'primary'"
                    link
                    size="small"
                    :disabled="action.disabled"
                    @click="runAction(action, row)"
                    >{{ action.label }}</el-button
                  >
                </template>
                <el-dropdown
                  v-if="overflowActions(row).length > 0"
                  trigger="hover"
                  class="g2-list-page__action-more"
                  @command="(command: ListPageAction) => runAction(command, row)"
                >
                  <el-button type="primary" link size="small">
                    {{ t('G2_LIST_MORE', '更多') }}
                    <el-icon class="g2-list-page__action-more-icon"><ArrowDown /></el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-for="action in overflowActions(row)"
                        :key="action.label"
                        :command="action"
                        :disabled="action.disabled"
                        >{{ action.label }}</el-dropdown-item
                      >
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </slot>
            </template>
          </el-table-column>
        </SortableTable>
      </div>
      <div ref="paginationRef" class="g2-list-page__pagination">
        <slot name="pagination" :pagination="pagination">
          <el-pagination
            v-model:current-page="pagination.pageNum"
            v-model:page-size="pagination.pageSize"
            :page-sizes="pageSizes"
            :total="pagination.total"
            layout="total, sizes, prev, pager, next, jumper"
            @size-change="handleSizeChange"
            @current-change="handlePageChange"
          />
        </slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="Row extends ListPageRow = ListPageRow">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  useSlots,
  watch,
} from 'vue'
import { ArrowDown } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { SortableTable, SortManagerButton, TableColumn } from '../table-sort'
import type { QueryFormData } from '../query-form/types'
import { useG2rainUi } from '../context'
import { useG2rainPlatformUi } from '../platform/provide'
import AdaptiveQueryForm from './AdaptiveQueryForm.vue'
import type {
  AdaptiveQueryOption,
  AdaptiveQuerySelectedItem,
  ListPageAction,
  ListPageColumn,
  ListPageProps,
  ListPageQueryField,
  ListPageRow,
} from './types'

const props = withDefaults(defineProps<ListPageProps<Row>>(), {
  queryFields: () => [],
  tools: () => [],
  baseQuery: () => ({}),
  actionMaxVisible: 3,
  pageSize: 10,
  pageSizes: () => [10, 20, 50, 100],
  selectable: false,
  rowSelectable: () => () => true,
  showIndex: false,
  showBaseTimeFields: false,
  onError: undefined,
})

const emit = defineEmits<{
  'selection-change': [rows: Row[]]
  'load-error': [error: unknown]
}>()

const slots = useSlots()
const ui = useG2rainUi()
const t = ui.translate
const platform = useG2rainPlatformUi()

/** 工具栏按钮无行参；schema 契约统一为 (row) => void，这里传空对象占位 */
const rowStub = {} as ListPageRow;
/** 按钮点击统一入口：工具栏传占位行，操作列传当前行 */
const runAction = (action: ListPageAction<Row>, row: ListPageRow) =>
  action.onClick(row as ListPageRow as Row);

const tableRef = ref()
const tableData = ref<Row[]>([])
const loading = ref(false)

const handleSelectionChange = (rows: Row[]) => {
  emit('selection-change', rows)
}

const indexMethod = (index: number) =>
  (pagination.pageNum - 1) * pagination.pageSize + index + 1;

const baseQueryForm = reactive<QueryFormData>({
  id: undefined,
  createTime: undefined,
  updateTime: undefined,
  sorts: undefined,
});

// 查询表单模型：按 queryFields 生成，默认空字符串；配置 defaultValue 的字段按原类型回填
// （数组默认值——如 daterange 的 [start, end]——保留数组形态，标量不做 String 化，
//  保证 select 的 number 选项值能正确匹配）
const initialQueryValue = (
  field: ListPageQueryField,
): string | number | Array<string | number> =>
  field.defaultValue === undefined ? '' : field.defaultValue;

const queryForm = reactive<Record<string, string | number | Array<string | number>>>(
  Object.fromEntries(
    props.queryFields.map((field) => [field.key, initialQueryValue(field)]),
  ),
);

// schema 动态追加的字段同步初始化，不删除已有值（支持异步菜单驱动的动态查询字段）
watch(
  () => props.queryFields,
  (fields) => {
    fields.forEach((field) => {
      if (!(field.key in queryForm)) {
        queryForm[field.key] = initialQueryValue(field);
      }
    });
  },
);

/** 查询值判空：'' / null / undefined / 空数组视为空；0 与 false 是有效条件 */
const isEmptyQueryValue = (value: unknown): boolean =>
  value == null ||
  value === '' ||
  (Array.isArray(value) && value.every((item) => item == null || item === ''));

type QueryValue = string | number | Array<string | number>;

/** loadOptions 异步加载的选项缓存，与查询表单共享，供已选条件显示名称 */
const loadedOptions = reactive<Record<string, AdaptiveQueryOption[]>>({});
const handleOptionsLoaded = (key: string, options: AdaptiveQueryOption[]) => {
  loadedOptions[key] = options;
};

/**
 * 已确认查询条件快照：只有点击「查询」「重置」或移除已选条件时才更新。
 * 翻页/改页大小/排序等隐式加载只读快照，避免提交尚未确认的表单编辑，
 * 保证请求参数与「已选条件」始终一致。
 */
const confirmedQuery = ref<{
  base: {
    id?: number
    createTime?: string[]
    updateTime?: string[]
    sorts?: string[]
  }
  business: Record<string, QueryValue>
}>({ base: {}, business: {} });

const cloneQueryValue = (value: QueryValue): QueryValue =>
  Array.isArray(value) ? [...value] : value;

const confirmQuery = () => {
  const base = confirmedQuery.value.base;
  confirmedQuery.value = {
    base: {
      id: baseQueryForm.id,
      createTime: baseQueryForm.createTime
        ? [...baseQueryForm.createTime]
        : undefined,
      updateTime: baseQueryForm.updateTime
        ? [...baseQueryForm.updateTime]
        : undefined,
      sorts: baseQueryForm.sorts ? [...baseQueryForm.sorts] : undefined,
    },
    business: Object.fromEntries(
      Object.entries(queryForm).map(([key, value]) => [
        key,
        cloneQueryValue(value),
      ]),
    ),
  };
  selectedQueryItems.value = buildSelectedQueryItems();
};

const selectedQueryItems = ref<AdaptiveQuerySelectedItem[]>([]);
const pagination = reactive({
  pageNum: 1,
  pageSize: props.pageSize,
  total: 0,
});

// ==================== 表格高度测量 ====================
// 用 max-height 而不是 height：这是「内容驱动 + 上限封顶」的混合策略——
// 数据少（含空数据）时表格按内容自然高度渲染，main 卡片随之收缩、
// 分页紧贴表格；数据多时表格被封顶到可用空间，由表格内部滚动，
// 此时卡片恰好伸展到根容器底部，页底不残留死空间。
//
// 可用高度从根容器推算（根 - 查询区 - 工具栏 - 分页区及各自间距），
// 不能测表格容器自身：卡片是内容驱动布局（flex: 0 1 auto）时，
// 容器高度 = 内容高度，用它当 max-height 会把表格锁死在当前高度。
// 间距全部读取 getComputedStyle 的实际值，样式调整不会使测量静默失准。
const MIN_TABLE_HEIGHT = 160;

const rootRef = ref<HTMLElement | null>(null);
const searchRef = ref<HTMLElement | null>(null);
const headerRef = ref<HTMLElement | null>(null);
const paginationRef = ref<HTMLElement | null>(null);
const tableBoxRef = ref<HTMLElement | null>(null);
const tableMaxHeight = ref<number | undefined>(undefined);
let heightResizeObserver: ResizeObserver | null = null;

const toPx = (value: string) => Number.parseFloat(value) || 0;
/** 区块 margin-bottom（查询区/工具栏与下文的间隔） */
const blockGap = (el: HTMLElement | null) =>
  el ? toPx(getComputedStyle(el).marginBottom) : 0;

const updateTableMaxHeight = () => {
  const root = rootRef.value;
  if (!root) return;
  const pagination = paginationRef.value;
  const paginationMarginTop = pagination
    ? toPx(getComputedStyle(pagination).marginTop)
    : 0;
  // main 卡片的上下 padding 在表格可用空间之外（卡片 = padding + 表格 + 分页）
  const mainEl = tableBoxRef.value?.parentElement;
  const mainStyle = mainEl ? getComputedStyle(mainEl) : null;
  const available =
    root.clientHeight -
    toPx(getComputedStyle(root).paddingTop) -
    toPx(getComputedStyle(root).paddingBottom) -
    (searchRef.value
      ? searchRef.value.offsetHeight + blockGap(searchRef.value)
      : 0) -
    (headerRef.value
      ? headerRef.value.offsetHeight + blockGap(headerRef.value)
      : 0) -
    (pagination ? pagination.offsetHeight + paginationMarginTop : 0) -
    (mainStyle ? toPx(mainStyle.paddingTop) + toPx(mainStyle.paddingBottom) : 0);
  if (available > 0) {
    tableMaxHeight.value = Math.max(available, MIN_TABLE_HEIGHT);
  }
};

onMounted(() => {
  // 有默认值的字段在初始加载时即视为已选条件（chips 与请求参数一致）
  confirmQuery();
  loadData();
  nextTick(() => {
    updateTableMaxHeight();
    if (!window.ResizeObserver || !rootRef.value) return;
    // 根高度由 CSS height:100% 跟随容器；查询区/工具栏的高度变化（折叠、展开、
    // 字段增删）与窗口缩放都会改变可用空间，分别观察。刻意不观察表格自身，
    // 避免测量值被表格内容反向影响（测量值只封顶，不追随内容）
    heightResizeObserver = new ResizeObserver(updateTableMaxHeight);
    heightResizeObserver.observe(rootRef.value);
    if (searchRef.value) heightResizeObserver.observe(searchRef.value);
    if (headerRef.value) heightResizeObserver.observe(headerRef.value);
    if (paginationRef.value) heightResizeObserver.observe(paginationRef.value);
  });
  // 窗口缩放兜底（根容器尺寸随之变化时 RO 也会触发，这里保证无 RO 环境下仍能重算）
  window.addEventListener('resize', updateTableMaxHeight);
});

onBeforeUnmount(() => {
  heightResizeObserver?.disconnect();
  window.removeEventListener('resize', updateTableMaxHeight);
});

// 操作列由 columns 中声明了 actions 字段的列承担（label/width/fixed 取自该列配置）；
// 未声明 actions 列但使用了 #actions 插槽时，在末尾自动补一个固定右侧的操作列
const actionsColumn = computed(() =>
  props.columns.find((column) => column.actions !== undefined),
);

// 数据列循环只渲染非操作列：actions 列仅提供 label/width/fixed 等配置，
// 由末尾的专属操作列统一渲染按钮——否则同一列会被渲染两次（数据列 + 操作列）
const dataColumns = computed(() =>
  props.columns.filter((column) => column.actions === undefined),
);

const hasActionColumn = computed(
  () => actionsColumn.value !== undefined || !!slots.actions,
);

const actionColumnLabel = computed(
  () => actionsColumn.value?.label ?? t('G2_LIST_ACTIONS', '操作'),
);
const actionColumnWidth = computed(() => actionsColumn.value?.width ?? 120);
const actionColumnFixed = computed(
  () => actionsColumn.value?.fixed ?? 'right',
);

// ==================== 权限解析 ====================

/**
 * 操作按钮权限状态，与既有 G2rainPermissionProvider.isEnabled 二态对齐：
 * - 未配置 permission 或 isEnabled(code) 为 true：可用
 * - isEnabled(code) 为 false：展示但置灰（二态不区分「未登记」与「不可用」）
 * - 应用未注入权限 Provider 时不静默放行，按钮置灰并上报缺失
 */
type ActionPermissionState = 'enabled' | 'disabled';

const getActionPermissionState = (
  action: ListPageAction<Row>,
): ActionPermissionState => {
  if (!action.permission) return 'enabled';
  const provider = platform.permission;
  if (!provider) {
    platform.onMissingProvider?.('permission');
    return 'disabled';
  }
  return provider.isEnabled(action.permission) ? 'enabled' : 'disabled';
};

/** 权限解析与行无关，整表只算一次；行级 visible 在渲染时逐行过滤 */
interface ResolvedAction extends ListPageAction<Row> {
  state: ActionPermissionState;
  disabled: boolean;
}

const resolvedRowActions = computed<ResolvedAction[]>(() =>
  (actionsColumn.value?.actions ?? [])
    .map((action) => ({
      ...action,
      state: getActionPermissionState(action),
    }))
    .map((item) => ({ ...item, disabled: item.state === 'disabled' })),
);

const resolvedTools = computed<ResolvedAction[]>(() =>
  (props.tools ?? [])
    .map((action) => ({
      ...action,
      state: getActionPermissionState(action),
    }))
    .map((item) => ({ ...item, disabled: item.state === 'disabled' })),
);

const getRowActions = (row: Row): ResolvedAction[] =>
  resolvedRowActions.value.filter(
    (item) => item.visible?.(row) !== false,
  );

const primaryActions = (row: Row) =>
  getRowActions(row).slice(0, props.actionMaxVisible);

const overflowActions = (row: Row) =>
  getRowActions(row).slice(props.actionMaxVisible);

const primaryTools = computed(() =>
  resolvedTools.value.slice(0, props.actionMaxVisible),
);
const overflowTools = computed(() =>
  resolvedTools.value.slice(props.actionMaxVisible),
);

// 配置了 tools schema、使用了 #header 插槽，或无操作列（需承载排序入口）时都渲染工具栏
const hasToolbar = computed(
  () =>
    resolvedTools.value.length > 0 ||
    !!slots.header ||
    !hasActionColumn.value,
);

// 查询卡：有业务查询字段或开启了基础时间字段才渲染
const hasSearchArea = computed(
  () => props.queryFields.length > 0 || props.showBaseTimeFields,
);

// ==================== 查询相关 ====================

const getCellSlotName = (column: ListPageColumn<Row>) =>
  column.slot || `col-${column.key}`;

const displayValue = (row: Row, key: string) => {
  const value = row[key];
  return value == null ? '' : String(value);
};

/** 单元格溢出 tooltip 配置：挂 popperClass 以便全局样式控制左对齐（弹层 teleport 到 body） */
const getTooltipOptions = (column: ListPageColumn<Row>) => {
  if (column.showOverflowTooltip === false) return false;
  return { popperClass: 'g2-list-page-cell-tooltip' };
};

/** 递归展开 selectTree 的 options，便于按 value 反查 label */
const flattenOptions = (
  options: AdaptiveQueryOption[],
): AdaptiveQueryOption[] =>
  options.flatMap((option) => [
    option,
    ...(option.children ? flattenOptions(option.children) : []),
  ]);

/** 已选条件名称：优先静态 options，其次 loadOptions 异步缓存 */
const getQueryDisplayValue = (field: ListPageQueryField, value: string) => {
  const options = field.options ?? loadedOptions[field.key] ?? [];
  return (
    flattenOptions(options).find((option) => String(option.value) === String(value))
      ?.label || value
  );
};

/** 数组值（如 daterange）拼接为可读展示 */
const getSelectedItemDisplay = (field: ListPageQueryField, value: unknown) => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => !isEmptyQueryValue(item))
      .map(String)
      .join(` ${t('G2_LBL_RANGE_TO', '至')} `);
  }
  return getQueryDisplayValue(field, String(value));
};

/** 从已确认快照构建已选条件，保证 chips 与请求参数一致 */
const buildSelectedQueryItems = () => {
  const items: AdaptiveQuerySelectedItem[] = [];
  const { base, business } = confirmedQuery.value;

  if (base.id != null) {
    items.push({
      key: 'id',
      label: t('G2_LIST_ID', 'ID'),
      value: base.id,
    });
  }
  if (base.createTime?.length === 2) {
    items.push({
      key: 'createTime',
      label: t('G2_QF_CREATE_TIME', '创建时间'),
      value: base.createTime.join(` ${t('G2_LBL_RANGE_TO', '至')} `),
    });
  }
  if (base.updateTime?.length === 2) {
    items.push({
      key: 'updateTime',
      label: t('G2_QF_UPDATE_TIME', '更新时间'),
      value: base.updateTime.join(` ${t('G2_LBL_RANGE_TO', '至')} `),
    });
  }

  props.queryFields.forEach((field) => {
    const value = business[field.key];
    if (isEmptyQueryValue(value)) return;
    items.push({
      key: field.key,
      label: field.label,
      value: getSelectedItemDisplay(field, value),
    });
  });

  return items;
};

const toOptionalNumber = (value: string | number) => {
  if (value === '' || value == null) return undefined;
  const numberValue = Number(value);
  return Number.isNaN(numberValue) ? undefined : numberValue;
};

const buildBusinessQuery = (): Record<string, unknown> => {
  const query: Record<string, unknown> = {};
  props.queryFields.forEach((field) => {
    const value = confirmedQuery.value.business[field.key];
    if (isEmptyQueryValue(value)) return;
    // 区间值（daterange 默认值等）按数组直传，与基础时间字段（createTime/updateTime）一致；
    // 标量按 valueType 决定是否转 number
    if (Array.isArray(value)) {
      query[field.key] = value.filter((item) => !isEmptyQueryValue(item));
      return;
    }
    query[field.key] =
      field.valueType === 'number' ? (toOptionalNumber(value) as number) : value;
  });
  return query;
};

const buildQueryParams = (): Record<string, unknown> => {
  const base = confirmedQuery.value.base;
  const baseQuery = Object.fromEntries(
    Object.entries(base).filter(
      ([, value]) =>
        value != null && (!Array.isArray(value) || value.length > 0),
    ),
  );
  // 用户手动排序优先，其次 baseQuery.sorts，最后无排序
  const userSorts =
    base.sorts && base.sorts.length > 0 ? base.sorts.join(';') : undefined;
  const sorts = userSorts || (props.baseQuery.sorts as string) || undefined;
  const { sorts: _ignored, ...fixedQuery } = props.baseQuery;
  return {
    ...baseQuery,
    ...buildBusinessQuery(),
    ...fixedQuery,
    sorts,
  };
};

// ==================== 必填查询拦截 ====================
// 设计稿约定：关键字类查询必填（如「搜索合同编号 / 客户单位名称」）。
// 为空时点「查询」给出提示；初始挂载 / 翻页 / 排序等隐式加载静默拦截，一律不调 fetchPage。

const findMissingRequired = (
  business: Record<string, QueryValue> = confirmedQuery.value.business,
): ListPageQueryField | undefined =>
  props.queryFields.find(
    (field) => field.required && isEmptyQueryValue(business[field.key]),
  );

/** silent=false（显式点击查询）校验实时表单并提示；true（隐式加载）仅按快照拦截 */
const checkRequiredFields = (silent = false): boolean => {
  const missing = findMissingRequired(silent ? undefined : queryForm);
  if (!missing) return true;
  if (!silent) {
    ElMessage.warning(
      t('G2_LIST_REQUIRED_WARNING', '请输入{label}').replace(
        '{label}',
        missing.label,
      ),
    );
  }
  return false;
};

/** 必填未满足被拦截时的空表提示：告知用户先输入必填项再查询（初始挂载 / 翻页 / 清空筛选均覆盖） */
const requiredMissingLabel = ref('');

const emptyText = computed(() =>
  requiredMissingLabel.value
    ? t('G2_LIST_REQUIRED_HINT', '请输入{label}后点击查询').replace(
        '{label}',
        requiredMissingLabel.value,
      )
    : t('G2_LIST_EMPTY', '暂无数据'),
);

// ==================== 数据加载 ====================
// 请求序号守卫：快速翻页/切查询时只让最后一次请求写回结果，
// 慢的旧响应到达后直接丢弃，避免旧数据覆盖新数据。

let requestSeq = 0;

const handleLoadError = (error: unknown) => {
  emit('load-error', error);
  if (props.onError) {
    props.onError(error);
    return;
  }
  ElMessage({
    type: 'error',
    message: t('G2_LIST_LOAD_FAILED', '加载列表失败'),
    duration: 3000,
  });
};

const loadData = async () => {
  // 先递增请求序号：必填拦截清空表格时，让在途旧请求失效，不写回已清空的数据
  const seq = ++requestSeq;
  const missing = findMissingRequired();
  if (missing) {
    // 在途请求的 finally 因序号失效不会关 loading，这里显式关闭
    loading.value = false;
    requiredMissingLabel.value = missing.label;
    tableData.value = [];
    pagination.total = 0;
    return;
  }
  requiredMissingLabel.value = '';
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.pageNum,
      pageSize: pagination.pageSize,
      ...buildQueryParams(),
    };
    const pageData = await props.fetchPage(params);
    if (seq !== requestSeq) return;
    tableData.value = pageData.records;
    pagination.total = pageData.total;
  } catch (error) {
    if (seq !== requestSeq) return;
    handleLoadError(error);
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
};

// ==================== 事件处理 ====================

const handleSearch = () => {
  if (!checkRequiredFields()) return;
  confirmQuery();
  pagination.pageNum = 1;
  loadData();
};

const handleReset = () => {
  // 基础字段（id/createTime/updateTime/sorts）由 AdaptiveQueryForm 内部清空
  props.queryFields.forEach((field) => {
    queryForm[field.key] = initialQueryValue(field);
  });
  // 同步清空表头与多列排序配置，否则请求无 sorts 但表格仍显示旧排序
  baseQueryForm.sorts = undefined;
  confirmedQuery.value.base.sorts = undefined;
  tableRef.value?.resetSort?.();
  pagination.pageNum = 1;
  // 恢复默认值后已选条件随之刷新（有默认值的字段重新出现在 chips 中）
  confirmQuery();
  // 必填字段若仍有默认值则正常查询，否则 loadData 内静默拦截
  loadData();
};

const handleRemoveSelected = (item: AdaptiveQuerySelectedItem) => {
  if (item.key === 'id') {
    baseQueryForm.id = undefined;
  } else if (item.key === 'createTime') {
    baseQueryForm.createTime = undefined;
  } else if (item.key === 'updateTime') {
    baseQueryForm.updateTime = undefined;
  } else if (item.key in queryForm) {
    queryForm[item.key] = '';
  }

  pagination.pageNum = 1;
  // 移除已选条件视为显式确认：刷新快照与 chips，不残留未确认编辑
  confirmQuery();
  loadData();
};

const handleSortChange = (params: Record<string, string>) => {
  // 排序状态由 ListPage 自行维护，不依赖查询表单是否渲染
  const sorts = Object.entries(params)
    .filter(([key, value]) => key && value)
    .map(([key, value]) => `${key},${value.toLowerCase() === 'desc' ? 'desc' : 'asc'}`);
  baseQueryForm.sorts = sorts.length ? sorts : undefined;
  // 排序同步进确认快照，但不提交未确认的表单编辑
  confirmedQuery.value.base.sorts = baseQueryForm.sorts
    ? [...baseQueryForm.sorts]
    : undefined;
  loadData();
};

const handleSizeChange = (size: number) => {
  // pageSize 由 v-model 已写回，这里只负责回到第一页
  pagination.pageSize = size;
  pagination.pageNum = 1;
  loadData();
};

const handlePageChange = (page: number) => {
  // pageNum 由 v-model 已写回
  pagination.pageNum = page;
  loadData();
};

defineExpose({
  /** 重新按当前页码加载 */
  loadData,
  /** 回到第一页并重新加载（新增/删除后使用） */
  refresh: () => {
    pagination.pageNum = 1;
    loadData();
  },
  /** 清空当前勾选。注意：SortableTable 未转发 clearSelection，需经其暴露的内部 el-table 实例（tableRef）调用 */
  clearSelection: () => {
    const inner = tableRef.value?.tableRef as
      | { clearSelection?: () => void }
      | undefined;
    inner?.clearSelection?.();
  },
  pagination,
  tableData,
});
</script>

<style scoped>
.g2-list-page {
  display: flex;
  flex-direction: column;
  /* 根高度交给父容器：独立运行时链路是 body(100%) -> #app(100%)，
     乾坤下再加 qiankun wrapper(100%)，由宿主内容区决定实际可用高度，
     不用 100dvh（嵌宿主时会比容器高出主应用顶栏/页签，撑出外层滚动条）。
     组件内部高度全部从 root.clientHeight 往下推算（updateTableMaxHeight）。 */
  height: 100%;
  background-color: var(--g2-bg-page);
  box-sizing: border-box;
  overflow: hidden;
}

.g2-list-page__search {
  position: relative;
  z-index: 10;
  flex-shrink: 0;
  margin-bottom: 12px;
}

.g2-list-page__header {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-bottom: 12px;
  padding: 12px;
  background-color: var(--g2-bg-container);
  border-radius: var(--g2-border-radius-base);
}

.g2-list-page__header :deep(.el-button + .el-button) {
  margin-left: 12px;
}

.g2-list-page__tool-more {
  margin-left: 12px;
}

.g2-list-page__sort-manager {
  margin-left: auto;
}

/* 表格 + 分页统一包在一张白卡里，与查询卡形成两块分区；
   卡片内容驱动（不伸展）：数据少时卡片按内容收缩、分页紧贴表格；
   数据多时表格被 max-height 封顶（updateTableMaxHeight 按根容器可用空间计算），
   卡片恰好撑到根容器底部，页底不残留死空间 */
.g2-list-page__main {
  display: flex;
  flex-direction: column;
  flex: 0 1 auto;
  min-height: 0;
  padding: 12px;
  background-color: var(--g2-bg-container);
  border-radius: var(--g2-border-radius-base);
  box-sizing: border-box;
}

.g2-list-page__table {
  /* 内容自然高度，超出可用空间时被压缩（配合 el-table max-height 内部滚动） */
  flex: 0 1 auto;
  min-height: 0;
  overflow: hidden;
}

/* 表头不允许换行：列名过长时省略号截断，避免表头被长注释撑高 */
.g2-list-page__table :deep(.el-table th .cell) {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.g2-list-page__action-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 操作列单元格：flex 布局统一按钮与「更多」dropdown 的垂直对齐（此前 dropdown 用
   vertical-align: middle、按钮用默认 baseline，两种参照系混用导致「更多」下漂）。
   .cell 是 el-table 内部渲染的元素，scoped 样式需 :deep 穿透 */
.g2-list-page__table :deep(.el-table td.g2-list-page__actions .cell) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
}

.g2-list-page__action-more {
  margin-left: 8px;
}

.g2-list-page__action-more-icon {
  margin-left: 2px;
  font-size: var(--g2-font-size-sm);
}

.g2-list-page__pagination {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>

<style>
/* show-overflow-tooltip 弹层 teleport 到 body，scoped 样式够不到，用全局类控制 */
.el-popper.g2-list-page-cell-tooltip {
  max-width: 480px;
  text-align: left;
  line-height: 18px;
}
</style>
