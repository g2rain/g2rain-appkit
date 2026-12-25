/**
 * ListPage 通用列表页组件类型定义
 *
 * 组件内部封装：查询（AdaptiveQueryForm）、表格（SortableTable）、分页、
 * 已选条件、排序桥接、操作列（含按钮过多自动折叠）。
 * 页面只需传入 columns / queryFields / actions schema 与 fetchPage 函数。
 */

/** G2Rain 标准分页数据形状；旧 `{ results, total }` 接口由页面侧适配为 records */
export interface ListPageData<Row = unknown> {
  records: Row[]
  total: number
  pageNum?: number
  pageSize?: number
  totalPages?: number
}

/** 分页查询函数类型：页面只传一个函数，不传整个 Api 类 */
export type ListPageFetcher<Row = unknown> = (
  params: Record<string, unknown>,
) => Promise<ListPageData<Row>>

/** 表格行基础形状；通过组件泛型 Row 收紧 */
export type ListPageRow = Record<string, unknown>

/** 表格列 schema；Row 用于收紧 formatter 与操作按钮回调的行类型 */
export interface ListPageColumn<Row = ListPageRow> {
  /** 字段名，同时作为 el-table-column 的 prop */
  key: string
  /** 列标题 */
  label: string
  /** 列宽（作为 minWidth 传给表格） */
  width?: number | string
  /** 是否固定列 */
  fixed?: 'left' | 'right' | boolean
  /** 是否参与排序（true 时注册进多列排序体系） */
  sortable?: boolean
  /** 文本格式化（状态映射、嵌套字段取值等）；配置后优先级低于插槽 */
  formatter?: (row: Row) => unknown
  /**
   * 自定义单元格插槽名。
   * 不传时默认为 `col-${key}`，页面可通过 `#col-xxx="{ row }"` 插槽自定义渲染；
   * 未提供插槽时按 formatter / 原始值展示。
   */
  slot?: string
  /** 单元格超长时是否省略展示，默认 true */
  showOverflowTooltip?: boolean
  /**
   * 操作列按钮 schema：在 columns 中声明本字段即为操作列，与数据列共用一份 schema。
   * 列的 label / width / fixed 直接作用于操作列（fixed 默认 right）。
   * 传空数组 `actions: []` 表示按钮全部来自 #actions 插槽，本字段仅作列配置；
   * 未声明 actions 列但使用了 #actions 插槽时，组件在末尾自动补一个
   * 不可配置的操作列（label「操作」、width 120、fixed right）。
   */
  actions?: ListPageAction<Row>[]
}

/** 操作列 / 工具栏按钮 schema */
export interface ListPageAction<Row = ListPageRow> {
  /** 按钮文案 */
  label: string
  /** 点击回调（工具栏按钮无行参，行内按钮传入当前行） */
  onClick: (row: Row) => void
  /** 按钮类型，默认 primary */
  type?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  /**
   * 权限元素码；按注入的 G2rainPermissionProvider.isEnabled 二态判定：
   * false 时按钮置灰展示（不区分「未登记」与「不可用」）；未注入 Provider 时置灰并上报。
   * 需要「未登记隐藏」的三态语义请走 #actions 插槽 + v-permission 指令。
   */
  permission?: string
  /** 行级可见性判断（仅操作列生效） */
  visible?: (row: Row) => boolean
}

/** 查询字段类型 */
export type AdaptiveQueryFieldType =
  | 'input'
  | 'select'
  | 'selectTree'
  | 'daterange'
  | 'date'
  | 'month'

export interface AdaptiveQueryOption {
  label: string
  value: string | number
  disabled?: boolean
  children?: AdaptiveQueryOption[]
}

export interface AdaptiveQueryFieldSchema {
  key: string
  label: string
  type?: AdaptiveQueryFieldType
  placeholder?: string
  clearable?: boolean
  filterable?: boolean
  /** 必填查询字段：为空时 ListPage 拦截查询（提示且不调接口） */
  required?: boolean
  /** 默认值：初始挂载与「清空筛选」时回填；daterange 传 [start, end] */
  defaultValue?: string | number | Array<string | number>
  options?: AdaptiveQueryOption[]
  loadOptions?: () => Promise<AdaptiveQueryOption[]>
  props?: Record<string, unknown>
}

export interface AdaptiveQuerySelectedItem {
  key: string
  label: string
  value: string | number
}

/**
 * 查询字段 schema，在 AdaptiveQueryFieldSchema 基础上增加：
 * - valueType: 'number' 时查询提交前自动 string -> number 转换
 * - required: 为空时查询被拦截——显式点「查询」给出提示，
 *   初始挂载/翻页/排序等隐式加载静默跳过，均不调 fetchPage
 */
export interface ListPageQueryField extends AdaptiveQueryFieldSchema {
  valueType?: 'number' | 'string'
}

/** ListPage 组件 Props（导出以支持声明生成与消费方类型引用） */
export interface ListPageProps<Row = ListPageRow> {
  /**
   * 分页查询函数，如 `TaskNodeApi.page`。
   * 只传函数不传整个 Api 类，组件不关心页面其余接口。
   */
  fetchPage: ListPageFetcher<Row>
  /**
   * 表格列 schema。操作列也在这里声明：给某列加 `actions` 字段即为操作列
   * （label / width / fixed 由该列配置承担），不再有独立的 actions prop。
   */
  columns: ListPageColumn<Row>[]
  /** 查询字段 schema（不含 id / createTime / updateTime 基础查询） */
  queryFields?: ListPageQueryField[]
  /**
   * 工具栏按钮 schema（如「新增」），左对齐展示，
   * 超过 actionMaxVisible 折叠进「更多」下拉；#header 插槽可完全自定义。
   */
  tools?: ListPageAction<Row>[]
  /**
   * 附加到每次查询的固定查询条件，如
   * `{ nodeType: 'ROOT_TASK', sorts: 'createTime,desc' }`。
   * 其中 sorts 仅在用户未手动排序时生效。
   */
  baseQuery?: Record<string, unknown>
  /** 操作列直接展示的按钮数量上限，超出的折叠进「更多」下拉（hover 展开） */
  actionMaxVisible?: number
  /** 初始每页条数 */
  pageSize?: number
  /** 可选每页条数列表 */
  pageSizes?: number[]
  /** 是否显示行勾选列（批量操作场景） */
  selectable?: boolean
  /** 行是否可勾选，默认全部可选 */
  rowSelectable?: (row: Row) => boolean
  /** 是否显示序号列（跟随分页自增） */
  showIndex?: boolean
  /** 是否展示基础时间查询字段（创建时间 / 更新时间），默认隐藏 */
  showBaseTimeFields?: boolean
  /**
   * 加载失败的自定义处理；不传时默认通过 ElMessage 展示。
   * 无论是否提供，都会发出 load-error 事件。
   */
  onError?: (error: unknown) => void
}
