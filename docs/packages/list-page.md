# ListPage 通用列表页组件

`ListPage` 是「查询（AdaptiveQueryForm）+ 表格（SortableTable）+ 分页 + 操作列」的整体封装。页面只写 schema 与回调，业务弹窗、跳转等业务逻辑全部留在页面。

- 入口：`@g2rain/ui`（`ListPage`、`AdaptiveQueryForm` 及全部类型）。权限经 `@g2rain/ui/platform` 的 `G2rainPlatformUi` 注入
- 依赖注入：平台权限经 `G2rainPlatformUi` Provider 提供，文案经 `useG2rainUi().translate` 提供，均带 fallback，未接线也能跑

## 安装接线

```ts
import { G2rainUi } from '@g2rain/ui'
import { G2rainPlatformUi } from '@g2rain/ui/platform'

app.use(G2rainUi, { /* translator 等 */ })
app.use(G2rainPlatformUi, {
  permission: {
    // 二态：isEnabled(code) 为 false 的按钮置灰（含未登记权限码），true 可用
    isEnabled: (code) => permissionService.isEnabled(code),
  },
})
```

ListPage 复用 `G2rainPermissionProvider` 既有的 `isEnabled` 二态契约，不扩展 Provider。二态无法区分「未登记」与「不可用」：未登记的权限码同样置灰展示。若需要未登记隐藏，请在 `#actions` 插槽路径用 `v-permission` 指令（其运行时为三态）。

## 快速开始

```vue
<script setup lang="ts">
import { ListPage } from '@g2rain/ui'
import type { ListPageColumn, ListPageQueryField } from '@g2rain/ui'

interface Settlement { orderNo: string; amount: number; receivedAmount: number }

// 操作列与数据列同一份 schema：列上声明 actions 字段即为操作列
const columns: ListPageColumn<Settlement>[] = [
  { key: 'orderNo', label: '账单编号', sortable: true },
  { key: 'amount', label: '账单金额' },
  { key: 'receivedAmount', label: '已回款金额' },
  {
    key: 'actions',
    label: '操作',
    width: 180,
    actions: [
      { label: '详情', onClick: (row) => openDetail(row) },
      { label: '回款', onClick: (row) => openReceive(row), permission: 'settlement:receive' },
      {
        label: '作废',
        type: 'danger',
        onClick: (row) => remove(row),
        permission: 'settlement:remove',
        visible: (row) => row.amount > 0,
      },
    ],
  },
]

const queryFields: ListPageQueryField[] = [
  { key: 'orderNo', label: '账单编号', valueType: 'number', required: true },
  {
    key: 'status',
    label: '回款状态',
    type: 'select',
    options: [{ label: '已回款', value: 'RECEIVED' }],
  },
]

const fetchPage = (params: Record<string, unknown>) =>
  SettlementApi.page({ ...params }) // 返回 { records, total, ... }
</script>

<template>
  <ListPage :fetch-page="fetchPage" :columns="columns" :query-fields="queryFields">
    <template #col-orderNo="{ row }">{{ row.orderNo }}</template>
  </ListPage>
</template>
```

若页面想完全自定义操作列（按钮直接写在模板里、权限用 `v-permission` 指令），给 columns 加一个 `actions: []` 的列声明并使用 `#actions` 插槽即可——空数组表示按钮 schema 为空、全部来自插槽，列的 label / width / fixed 照常生效：

```vue
<!-- columns 中：{ key: 'actions', label: '操作', width: 180, actions: [] } -->
<template #actions="{ row }">
  <el-button v-permission="'settlement:detail'" link type="primary" @click="openDetail(row)">
    详情
  </el-button>
</template>
```

## Props

| Prop | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `fetchPage` | `(params) => Promise<ListPageData<Row>>` | 必填 | 分页查询函数。只传函数不传 Api 类；返回 `{ records, total, ... }` |
| `columns` | `ListPageColumn<Row>[]` | 必填 | 列 schema，**操作列也在此声明**（见下文 `actions` 字段） |
| `queryFields` | `ListPageQueryField[]` | — | 查询字段 schema；支持动态追加（watch 生效）。基础 id/时间查询由 `showBaseTimeFields` 控制是否展示 |
| `tools` | `ListPageAction<Row>[]` | — | 工具栏按钮（左对齐），超过 `actionMaxVisible` 折叠进「更多」下拉 |
| `baseQuery` | `Record<string, unknown>` | — | 附加到每次查询的固定条件；其中 `sorts` 仅在用户未手动排序时生效 |
| `actionMaxVisible` | `number` | 3 | 操作列/工具栏直接展示的按钮数上限，超出折叠进「更多」 |
| `pageSize` | `number` | 10 | 初始每页条数 |
| `pageSizes` | `number[]` | `[10, 20, 50, 100]` | 可选每页条数 |
| `selectable` | `boolean` | false | 显示行勾选列 |
| `rowSelectable` | `(row) => boolean` | — | 行是否可勾选 |
| `showIndex` | `boolean` | false | 显示序号列（跟随分页自增） |
| `showBaseTimeFields` | `boolean` | false | 展示创建/更新时间基础查询 |
| `onError` | `(error) => void` | — | 加载失败接管；不传默认 ElMessage 提示。无论是否提供都发 `load-error` 事件 |

### ListPageColumn

| 字段 | 说明 |
| --- | --- |
| `key` / `label` | 字段名与标题 |
| `width` | 数据列传 minWidth；操作列传 width |
| `fixed` | 固定列（操作列默认 right） |
| `sortable` | `true` 注册进多列排序体系（排序参数与 QueryForm 桥接） |
| `formatter` | `(row) => unknown`，文本格式化；优先级低于插槽 |
| `slot` | 自定义单元格插槽名；不传默认 `col-${key}` |
| `showOverflowTooltip` | 超长省略，默认 true |
| `actions` | **操作列声明**：带此字段的列即操作列，值为 `ListPageAction[]`；label/width/fixed 直接作用于操作列。插槽路径传空数组 `actions: []`（按钮全部来自 `#actions` 插槽，字段仅作列配置）。未声明 actions 列但使用 `#actions` 插槽时，组件在末尾自动补一个固定右侧的操作列（默认 label「操作」、width 120，不可配置） |

### ListPageAction

| 字段 | 说明 |
| --- | --- |
| `label` / `type` | 文案与按钮类型（默认 primary） |
| `onClick(row)` | 点击回调；工具栏与行内按钮契约一致，工具栏收到占位行 |
| `permission` | 页面元素权限码，二态行为见下文「权限两条路径」 |
| `visible(row)` | 行级显隐（仅操作列生效） |

### 查询字段（ListPageQueryField）

在 `AdaptiveQueryFieldSchema`（key/label/type/options/defaultValue 等，type 支持 input/select/selectTree/daterange/date/month）之上扩展：

- `valueType: 'number'`：提交前自动 string → number 转换
- `defaultValue`：初始挂载与「清空筛选」时回填，并进入首次查询与已选条件 chips；**按原类型回填**——标量不做 String 化（select 的 number 选项值可匹配），daterange 传 `[start, end]` 数组并按数组直传后端
- `required: true`：为空时**显式点击「查询」**会被拦截并提示，初始挂载/翻页/排序等**隐式加载静默跳过**，均不调 `fetchPage`（字段有 defaultValue 即视为满足）
- `loadOptions: () => Promise<AdaptiveQueryOption[]>`：异步选项

## 事件

| 事件 | 载荷 | 说明 |
| --- | --- | --- |
| `selection-change` | `rows: Row[]` | 勾选变化（`selectable` 时） |
| `load-error` | `error: unknown` | 加载失败；始终发出，展示行为由 `onError` 决定 |

## 暴露方法（defineExpose）

| 成员 | 说明 |
| --- | --- |
| `loadData()` | 按当前页码重新加载 |
| `refresh()` | 回到第一页并重新加载（新增/删除后使用） |
| `clearSelection()` | 清空勾选（内部经 SortableTable 转发，若后续 appkit 补齐转发可简化） |
| `pagination` / `tableData` | 当前分页状态与数据（只读使用） |

## 插槽

| 插槽 | 作用域 | 说明 |
| --- | --- | --- |
| `#header` | — | 工具栏整块替换（完全自定义时替代 tools） |
| `#col-{key}` / 自定义 `column.slot` | `{ row }` | 单元格自定义渲染 |
| `#expand` | `{ row }` | 展开行内容 |
| `#actions` | `{ row }` | 操作列整块替换。**此路径权限自理**：直接用 `v-permission` 指令，页面按钮保持在应用源码模板里，可被 `build-config` 静态扫描登记 |
| `#pagination` | `{ pagination }` | 分页整块替换 |

## 权限：两条路径并存

| 路径 | 适用场景 | 权限登记方式 |
| --- | --- | --- |
| schema `actions` / `tools` 的 `permission` 字段 | 需要「更多」折叠、行级 `visible`、集中管理 | 权限码是 schema 数据，**不在模板里**，应用侧需自行保证登记（如清单/生成器产出），并跑校验防止漏登记导致按钮静默消失 |
| `#actions` 插槽 + `v-permission` 指令 | 按钮数少、希望走现有 `build-config` 静态扫描 | 指令写在应用模板里，扫描器可直接识别，schema 无需额外处理 |

两条路径行为不同：schema 路径为 `isEnabled` 二态（false 置灰，未登记同样置灰）；插槽路径的 `v-permission` 指令运行时为三态（未登记隐藏、VISIBLE 置灰、ENABLED 可用）。

## 权限缺失行为（onMissingProvider）

组件带 `permission` 字段的按钮时，若应用未注入 `permission` Provider，会调用 `G2rainPlatformUi` 的 `onMissingProvider('permission')`，并将带权限码的按钮一律置灰——不会静默可用。

## 样式与主题

根容器铺满父级（`height: 100%`，无内边距）；背景/边框/文字全部使用 `--g2-*` 主题变量，亮暗主题自动跟随。表格高度采用「内容驱动 + 上限封顶」混合策略：主卡片与表格均为 `flex: 0 1 auto`，数据少时按内容自然高度渲染、分页紧贴表格；数据多时表格被 `max-height` 封顶并内部滚动。`max-height` 由 `updateTableMaxHeight` 从根容器 `clientHeight` 减去查询区、工具栏、分页区及各自间距推算（下限 `MIN_TABLE_HEIGHT = 160`），间距读取 `getComputedStyle` 实际值，且刻意不观察表格自身以避免测量值被内容反向锁死。宿主容器须有确定高度或为 flex 布局。

## 有意调整与迁移说明

迁移到本组件时的调整（**有破坏性改动**，页面需按以下方式迁移）：

- 操作列并入 columns：删除独立 `actions` prop 与 `actionWidth` prop，操作列改为在 `columns` 中声明（列上加 `actions` 字段，label/width/fixed 取自该列）。原 `:actions="list"` → 列表末尾加 `{ key: 'actions', label: '操作', width: 180, actions: list }`；原 `:action-width="180"` → 该列 `width: 180`
- 权限：`usePermission` 直连改为 Provider 注入，复用既有 `isEnabled` 二态契约（false 置灰），**不扩展 Provider**。与原三态（未登记隐藏）的差异：未登记权限码现在置灰而非隐藏，需要隐藏语义的页面走 `#actions` 插槽 + `v-permission`
- 文案：硬编码中文改 Translator（`G2_LIST_*` / `G2_QF_*` 键 + 中文 fallback；时间类复用 `QueryForm` 既有键 `G2_PH_TIME_START` / `G2_PH_TIME_END` / `G2_LBL_RANGE_TO`）
- 类型：`@platform/types` 的 `PageData` 改为包内泛型 `ListPageData<Row>`；组件泛型 `<Row>` 收紧插槽/事件/回调行类型；公开 API 无 `any`
- 颜色：`#f5f7fa`/`#fff` 改 `--g2-bg-page`/`--g2-bg-container` 等主题变量
- 修复：请求序号守卫（快速翻页/切查询时慢的旧响应不再覆盖新数据，必填拦截清空表格时同样让在途请求失效）、权限解析整表缓存一次、操作列模板合并（非排序列行为不变）、分页 v-model 冗余赋值去除、高度测量改读 computed style、未声明操作列时排序入口退到工具栏右侧、无查询区时排序照常生效、值为 `0` 的查询条件不被丢弃、重置时同步清空表头排序
- 新增：`pageSizes`、`#pagination` 插槽、`load-error` 事件 + `onError` 接管、`queryFields` 动态追加、`loadOptions` 异步选项在已选条件中显示名称（加载失败提示且不抛未捕获异常）

## 查询条件确认语义

表单编辑与已确认条件分离：只有点击「查询」「重置」或移除已选条件时才刷新确认快照与「已选条件」chips；翻页、改页大小、排序等隐式加载只读快照，不提交未确认的编辑。排序状态由 ListPage 自身维护，不依赖查询表单是否渲染。

## 已知限制

- `clearSelection` 经 SortableTable 内层 el-table 实例转发实现，待 appkit 侧补齐 expose 后可简化
- `queryFields` 支持动态追加，但运行中变更字段类型/选项不会重置已填查询值
- 后端返回旧 `{ results, total }` 形状时，由页面在 `fetchPage` 中适配为 `records`
