# 平台数据组件与 Provider

OrganSelect、DictSelect、DictText、StatusSwitch 从 `@g2rain/ui/platform` 导入，不进入 `@g2rain/ui` 根入口。组织、字典和状态带有 G2rain 默认字段与行为；具体 API、Token、权限范围与缓存通过 `G2rainPlatformUi` 装配。通用 `QueryForm`、`RemoteSelect` 仍从根入口导入。当前交付这四个组件，UserSelect 后续沿用 EntityDataProvider，尚未实现。

## 应用入口

```ts
import { G2rainUi } from '@g2rain/ui'
import { G2rainPlatformUi } from '@g2rain/ui/platform'

app.use(G2rainUi, {
  locale: () => localeStore.locale,
  translate: (key, fallback) => t(key, fallback),
})
app.use(G2rainPlatformUi, {
  // 应用可仅在开发环境提供诊断回调。
  onMissingProvider: name => console.warn(`Missing ${name} provider`),
  // 页面元素权限：StatusSwitch 传 permission 时按此判断能否操作
  permission: { isEnabled: code => PageElementPermission.isEnabled(code) },
  dataProviders: {
    organ: {
      loadOptions: ({ key, value, signal, query }) =>
        organApi.select({ ...query, key, value }, { signal }),
      getPolicy: () => ({
        defaultValue: tokenStore.isAdminCompany ? null : tokenStore.organId,
        clearable: tokenStore.isAdminCompany,
        autoSelectFirstWhenEmpty: !tokenStore.isAdminCompany && tokenStore.organId == null,
      }),
    },
    dict: {
      loadOptions: ({ code, usageCode, dictCode, locale, signal }) =>
        dictService.select({ code, usageCode, dictCode, locale }, { signal }),
    },
  },
})
```

上例 API 是应用适配示意，按实际方法签名实现。语言回调应读取响应式状态。缓存按语言、查询范围隔离，由应用管理；会话切换时应用负责失效缓存。Provider 可忽略可选 signal，但组件会阻止过期结果回写。

## 使用方式

```vue
<script setup lang="ts">
import { OrganSelect, DictText, StatusSwitch } from '@g2rain/ui/platform'
</script>

<template>
  <OrganSelect v-model="form.organId" />
  <DictText :value="row.status" usage-code="member_status" />
  <StatusSwitch v-model="row.status" :disabled="!canEdit"
    :api-method="({ nextValue }) => memberApi.updateStatus(row.id, nextValue)"
    @error="showUpdateError" />
</template>
```

OrganSelect 保留数值 ID、organId/organName 默认字段、200px 宽度、300ms 防抖、prefetchOnOpen=true，以及 update:modelValue/change/clear。支持 apiMethod、defaultValue、clearable、autoSelectFirstWhenEmpty，显式 Props 优先于 Provider，显式传 `defaultValue=null` 表示不回填默认机构；默认无策略时允许清空、不自动选择。搜索和数值 ID 回显复用 RemoteSelect，语言变化由 RemoteSelect 清空缓存并重新加载。提供 focus/openDropdown。组织加载错误通过 error 发出。

DictText 保留 value、usageCode、apiMethod、valueKey=code、labelKey=name、placeholder='-'；新增 dictCode 和 options。优先级 options（包括空数组）> apiMethod > Provider。数字按字符串匹配，布尔值兼容 true/1/yes/y、false/0/no/n，未匹配值显示原值。响应值、语言与字典范围变化，取消旧请求；错误通过 error 发出。默认 Slot 提供 text/loading。

StatusSwitch 默认 ACTIVE/INACTIVE、inlinePrompt=true，保留 apiMethod({nextValue,prevValue})、success/error 载荷。新增 submit(next,previous)，优先于 apiMethod；传 permission（页面元素权限码）时按注入的 permission.isEnabled 计算 disabled，未注入则不可操作并触发 onMissingProvider('permission')；均不提供时仅本地切换。显式 options 优先于 fetchOptions 和字典 Provider，usageCode/dictCode 指定字典；字典加载错误触发 load-error。提交时禁用重复操作，失败保持原值；父组件在等待期间更改 modelValue 时跳过 update:modelValue/change，但仍发 success；卸载后不再发事件。

### ListPage 通用列表页

完整 API（Props/事件/插槽/暴露方法、权限两条路径、迁移调整）见 [list-page.md](./list-page.md)。

「查询（AdaptiveQueryForm）+ 表格（SortableTable）+ 分页 + 操作列」的整体封装。页面只写列 schema、查询字段 schema、操作按钮回调与 fetchPage 函数；业务弹窗留在页面。来源为 `aaas-billcenter-app` 的本地 ListPage 组件，按 Appkit 约定去耦后迁入。

- `fetchPage(params)` 返回 `{ records, total, pageNum?, pageSize?, totalPages? }`；旧 `{ results, total }` 接口在页面侧适配为 `records`，组件契约不动。泛型 `Row` 收紧行类型，插槽与 `selection-change` 均携带行类型。
- 查询字段支持 input/select/selectTree/daterange/date/month；`valueType: 'number'` 提交前自动 string→number；`required` 字段为空时拦截查询：显式点「查询」给出提示，初始挂载/翻页/排序等隐式加载静默跳过，均不调 fetchPage，空表提示「请输入{label}后点击查询」。
- 操作列与数据列共用一份 `columns` schema：列上声明 `actions` 字段即为操作列（label/width/fixed 取自该列），无独立 actions prop。操作列与工具栏 schema 支持 `permission` 二态（`isEnabled` false 置灰）与行级 `visible`；超出 `actionMaxVisible` 折叠进「更多」下拉。`#actions`/`#header` 插槽完全覆盖对应区域，此时权限与折叠由页面自理。
- 权限经 permission Provider 注入，复用既有 `isEnabled` 二态契约，不扩展 Provider；未注入时按钮置灰并触发 onMissingProvider('permission')，不静默放行。
- 快速翻页/切查询时按请求序号守卫，只应用最后一次请求结果；加载失败发出 `load-error`，可通过 `onError` 接管展示（默认 ElMessage）。
- 排序即查询：列头排序与多列排序配置变化写入 sorts 并立即重查；`baseQuery.sorts` 仅在用户未手动排序时生效。
- 布局：根容器 `height: 100%`，表格 max-height 从根容器与各区块实际渲染尺寸推算（间距读取 computed style），数据少时按内容收缩、多时表格内部滚动；宿主容器须有确定高度或为 flex 布局。

## 有意调整与迁移

- StatusSwitch 从旧版“先更新、失败回滚”改成“成功后更新”。成功时若 modelValue 仍为提交前值，顺序为 update:modelValue、change、success；外部已改值则仅 success；失败仅 error。
- 不再自动 ElMessage 弹出提示；旧 successMessage/errorMessage 改由 success/error 事件处理，避免重复提示。
- OrganSelect 不读 Token Store；旧默认组织策略需要按上述 getPolicy 注入。
- 缺失加载器不发网络请求，调用可选 onMissingProvider；不会猜测业务 Endpoint。
- 保留原 apiMethod 作为单组件覆盖入口；公共包不会自动替换业务 App 的本地副本，迁移仍由各 App 显式完成并验证。
- ListPage 迁移调整：`usePermission`（platform 直连）改为 permission Provider 注入；硬编码中文改 Translator；`#f5f7fa`/`#fff` 等颜色改 `--g2-*` 主题变量；`@platform/types` 的 `PageData` 改为包内 `ListPageData` 泛型；新增请求序号守卫、权限解析缓存、查询字段 schema 动态追加与 `#pagination` 插槽。操作列模板按 TableColumn `sortable=false` 行为合并为单分支，非排序列行为不变。

## 扩展与来源

`EntityDataProvider<T>` 统一 key/value 搜索与回显、signal、locale、query。`dataProviders.entities` 预留 User 等实体加载器，后续新增专门的交互组件，不自动推断实体字段。

基准来自 `g2rain-member-app` 的三个组件，并核对 CMS/Manager 组织版本差异；来源按当时工作树记录，不虚构 commit。保留布尔字典匹配和组织策略，状态提交变化如上。

单元测试覆盖注入与 Prop 优先级、字典旧请求竞态、组织默认值、状态重复提交及失败语义；Playground 演示 Provider 组织、字典与状态成功/失败。2026-09-20 用户确认 Appkit 在 `g2rain-member-app` 上已基本验证成功；该结论证明真实 App 接入方向，不等同于 Main Shell `/main` 接线或所有平台联合验收项完成。
