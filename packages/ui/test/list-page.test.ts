import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ListPage from '../src/list-page/ListPage.vue'
import AdaptiveQueryField from '../src/list-page/AdaptiveQueryField.vue'
import { ElMessage } from 'element-plus'
import { G2RAIN_PLATFORM_UI } from '../src/platform/provide'
import type { G2rainPlatformUiOptions } from '../src/platform/provide'
import type { ListPageData, ListPageRow } from '../src/list-page/types'

vi.mock('element-plus', () => ({
  ElMessage: Object.assign(vi.fn(), { warning: vi.fn(), error: vi.fn() }),
  ElConfigProvider: { template: '<div><slot /></div>' },
}))

const page = (
  records: Record<string, unknown>[],
  total = records.length,
): ListPageData<ListPageRow> => ({
  records,
  total,
})

/** 取 fetchPage 最近一次调用的参数（避免 mock 零参签名导致的元组类型报错） */
const lastParams = (fetchPage: { mock: { calls: unknown[][] } }) =>
  fetchPage.mock.calls.at(-1)?.[0] as Record<string, unknown>

const stubs = {
  // SortableTable 透传 data 与插槽，并提供排序触发按钮
  SortableTable: {
    template:
      '<div><slot /><button class="table-sort" @click="$emit(\'sort-change\', { id: \'descending\' })">sort</button></div>',
    props: ['data', 'emptyText', 'maxHeight'],
    emits: ['sort-change'],
  },
  'el-table': { template: '<div><slot /></div>' },
  G2SortDialog: { template: '<div />' },
  'el-table-column': { template: '<div><slot :row="{ id: 1 }" /></div>' },
  AdaptiveQueryForm: {
    // 渲染已选条件 chips + 模拟表单输入/查询/重置/异步选项加载
    template: `<div>
      <span v-for="item in selectedItems" :key="item.key" class="aqf-chip">{{ item.value }}</span>
      <input class="aqf-input" :value="queryModel.keyword" @input="queryModel.keyword = $event.target.value" />
      <button class="aqf-search" @click="$emit('search')">search</button>
      <button class="aqf-reset" @click="$emit('reset')">reset</button>
      <button class="aqf-remove" @click="$emit('remove-selected', { key: 'keyword', label: '编号', value: 'A' })">remove</button>
      <button class="aqf-options" @click="$emit('options-loaded', 'organId', [{ label: '总部', value: 1 }])">options</button>
    </div>`,
    props: ['selectedItems', 'queryModel', 'loadedOptions'],
    emits: ['search', 'reset', 'remove-selected', 'options-loaded'],
  },
  'el-form-item': { template: '<div><slot /></div>' },
  'el-button': {
    template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>',
    inheritAttrs: false,
  },
  'el-dropdown': {
    template: '<div><slot /><slot name="dropdown" /></div>',
  },
  'el-dropdown-menu': { template: '<div><slot /></div>' },
  'el-dropdown-item': { template: '<div />' },
  'el-icon': { template: '<i><slot /></i>' },
  'el-pagination': { template: '<div />' },
}

const globalStubs = {
  stubs,
  directives: { loading: {} },
}

/** VTU 插槽内容：模板字符串 / 带 template 的对象 / 作用域插槽函数 */
type TestSlotContent =
  | string
  | { template: string }
  | ((props: { row: ListPageRow }) => unknown)

interface MountOptions {
  props?: Record<string, unknown>
  slots?: Record<string, TestSlotContent>
  permission?: {
    isEnabled: (code: string) => boolean
  }
  /** 使用真实 SortableTable 以验证排序状态与 resetSort */
  useRealTable?: boolean
}

function mountListPage({
  props = {},
  slots = {},
  permission,
  useRealTable = false,
}: MountOptions = {}) {
  const fetchPage = vi.fn(async () => page([{ id: 1 }]))
  const onMissingProvider = vi.fn()
  const platformOptions: G2rainPlatformUiOptions = {
    permission,
    onMissingProvider,
  }
  const wrapper = mount(ListPage, {
    props: {
      fetchPage,
      columns: [{ key: 'id', label: 'ID' }],
      ...props,
    },
    slots,
    global: {
      ...globalStubs,
      stubs: useRealTable ? { ...stubs, SortableTable: false } : stubs,
      provide: { [G2RAIN_PLATFORM_UI]: platformOptions },
    },
  })
  return { wrapper, fetchPage, onMissingProvider }
}

describe('ListPage', () => {
  it('blocks implicit load and shows hint when required field is empty', async () => {
    const { wrapper, fetchPage } = mountListPage({
      props: {
        queryFields: [{ key: 'keyword', label: '合同编号', required: true }],
      },
    })
    await wrapper.vm.$nextTick()
    expect(fetchPage).not.toHaveBeenCalled()
    expect(wrapper.vm.tableData).toEqual([])
    expect(wrapper.text()).not.toBe('')
  })

  it('loads with defaults: scalar, number valueType, and daterange array', async () => {
    const { fetchPage, wrapper } = mountListPage({
      props: {
        queryFields: [
          { key: 'keyword', label: '编号', required: true, defaultValue: 'B-001' },
          { key: 'organId', label: '机构', valueType: 'number', defaultValue: '42' },
          // number 类型默认值不做 String 化，select 的 number 选项值可匹配
          { key: 'status', label: '状态', type: 'select', defaultValue: 2, options: [
            { label: '待结算', value: 1 },
            { label: '已结算', value: 2 },
          ] },
          // daterange 数组默认值保留数组形态直传
          {
            key: 'dateRange',
            label: '账期',
            type: 'daterange',
            defaultValue: ['2026-01-01', '2026-12-31'],
          },
        ],
      },
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalled())
    const params = (fetchPage.mock.calls[0] as unknown[])[0] as Record<string, unknown>
    expect(params.keyword).toBe('B-001')
    expect(params.organId).toBe(42)
    expect(params.status).toBe(2)
    expect(params.dateRange).toEqual(['2026-01-01', '2026-12-31'])
    expect(params.pageNum).toBe(1)
    expect(params.pageSize).toBe(10)
    // 初始挂载即有默认条件的已选 chips（值为渲染内容）
    await wrapper.vm.$nextTick()
    const text = wrapper.text()
    expect(text).toContain('B-001')
    expect(text).toContain('2026-01-01 至 2026-12-31')
  })

  it('ignores stale responses from earlier requests', async () => {
    let resolveFirst!: (data: ListPageData<ListPageRow>) => void
    const fetchPage = vi
      .fn<
        (params: Record<string, unknown>) => Promise<ListPageData<ListPageRow>>
      >()
      .mockImplementationOnce(
        (_params: Record<string, unknown>) =>
          new Promise<ListPageData<ListPageRow>>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockImplementationOnce(async () => page([{ id: 2 }], 1))

    const wrapper = mount(ListPage, {
      props: { fetchPage, columns: [{ key: 'id', label: 'ID' }] },
      global: globalStubs,
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1))

    const exposed = wrapper.vm as unknown as { loadData: () => void; tableData: unknown[] }
    exposed.loadData()
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(exposed.tableData).toEqual([{ id: 2 }]))

    // 旧请求此时才返回，不允许覆盖第二次的结果
    resolveFirst(page([{ id: 999 }], 1))
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect(exposed.tableData).toEqual([{ id: 2 }])
  })

  it('resolves action permission states: enabled and disabled', async () => {
    const { wrapper } = mountListPage({
      props: {
        columns: [
          { key: 'id', label: 'ID' },
          {
            key: 'actions',
            label: '操作',
            actions: [
              { label: 'enabled', onClick: () => {}, permission: 'a:ok' },
              { label: 'denied', onClick: () => {}, permission: 'a:no' },
              { label: 'free', onClick: () => {} },
            ],
          },
        ],
      },
      permission: { isEnabled: (code) => code === 'a:ok' },
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('free'))
    const text = wrapper.text()
    expect(text).toContain('enabled')
    expect(text).toContain('denied')

    const buttons = wrapper.findAll('button')
    const enabled = buttons.find((b) => b.text() === 'enabled')
    const denied = buttons.find((b) => b.text() === 'denied')
    expect(enabled?.attributes('disabled')).toBeUndefined()
    expect(denied?.attributes('disabled')).toBeDefined()
  })

  it('renders the actions column once, not duplicated as a data column', async () => {
    const { wrapper } = mountListPage({
      props: {
        columns: [
          { key: 'id', label: 'ID' },
          {
            key: 'actions',
            label: '操作',
            width: 180,
            actions: [{ label: 'detail', onClick: () => {} }],
          },
        ],
      },
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('detail'))
    // 带 actions 字段的列只提供 label/width 等配置给专属操作列，
    // 不允许再进入数据列循环渲染出第二个操作栏
    const dataActionColumns = wrapper
      .findAllComponents({ name: 'TableColumn' })
      .filter((c) => c.vm.$attrs.prop === 'actions')
    expect(dataActionColumns).toHaveLength(0)
  })

  it('applies actions-column config (width/fixed) when buttons come from the #actions slot', async () => {
    const { wrapper } = mountListPage({
      props: {
        columns: [
          { key: 'id', label: 'ID' },
          // actions: [] 仅作列配置（label/width/fixed 生效），按钮全部来自插槽
          { key: 'actions', label: '操作', width: 280, actions: [] },
        ],
      },
      slots: {
        actions: `<template #actions="{ row }">
          <button class="slot-btn">slot-detail</button>
        </template>`,
      },
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('slot-detail'))
    // actions: [] 的列同样不能进入数据列循环渲染成空白列
    const dataActionColumns = wrapper
      .findAllComponents({ name: 'TableColumn' })
      .filter((c) => c.vm.$attrs.prop === 'actions')
    expect(dataActionColumns).toHaveLength(0)
    // 操作列存在且配置生效：width/fixed 取自列声明（stub 上 attrs 透传到根元素）
    const actionColumns = wrapper.findAll('[label="操作"]')
    expect(actionColumns).toHaveLength(1)
    expect(actionColumns[0].attributes('width')).toBe('280')
    expect(actionColumns[0].attributes('fixed')).toBe('right')
  })

  it('disables actions and reports when permission provider is missing', async () => {
    const { wrapper, onMissingProvider } = mountListPage({
      props: {
        columns: [
          {
            key: 'actions',
            label: '操作',
            actions: [{ label: 'guarded', onClick: () => {}, permission: 'a:x' }],
          },
        ],
      },
      // permission 不传：platformOptions 里仍是 undefined，触发缺失上报
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('guarded'))
    expect(onMissingProvider).toHaveBeenCalledWith('permission')
    const buttons = wrapper.findAll('button')
    expect(buttons.find((b) => b.text() === 'guarded')?.attributes('disabled')).toBeDefined()
  })

  it('folds overflow row actions into the more dropdown', async () => {
    const { wrapper } = mountListPage({
      props: {
        actionMaxVisible: 2,
        columns: [
          {
            key: 'actions',
            label: '操作',
            actions: [1, 2, 3, 4].map((n) => ({
              label: `action-${n}`,
              onClick: () => {},
            })),
          },
        ],
      },
    })
    await vi.waitFor(() => expect(wrapper.text()).toContain('action-1'))
    const text = wrapper.text()
    expect(text).toContain('action-1')
    expect(text).toContain('action-2')
    expect(text).toContain('更多')
    // overflow 项不出现在平铺区（stub 中 dropdown 内容一并渲染，只断言计数边界）
    const buttons = wrapper.findAll('button').map((b) => b.text())
    expect(buttons.filter((t) => t.startsWith('action-'))).toHaveLength(2)
  })

  it('emits load-error and uses custom onError instead of default toast', async () => {
    const onError = vi.fn()
    const fetchPage = vi.fn(async () => {
      throw new Error('boom')
    })
    const wrapper = mount(ListPage, {
      props: {
        fetchPage,
        columns: [{ key: 'id', label: 'ID' }],
        onError,
      },
      global: globalStubs,
    })
    await vi.waitFor(() => expect(onError).toHaveBeenCalled())
    expect(wrapper.emitted('load-error')).toHaveLength(1)
  })

  it('submits only confirmed query conditions on implicit reload', async () => {
    const { wrapper, fetchPage } = mountListPage({
      props: {
        queryFields: [
          { key: 'keyword', label: '编号', required: true, defaultValue: 'A' },
        ],
      },
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalled())
    expect(lastParams(fetchPage).keyword).toBe('A')

    // 修改表单但不点「查询」
    await wrapper.find('.aqf-input').setValue('B')
    ;(wrapper.vm as unknown as { loadData: () => void }).loadData()
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2))
    expect(lastParams(fetchPage).keyword).toBe('A')
    expect(wrapper.findAll('.aqf-chip').map((c) => c.text())).toEqual(['A'])

    // 点击「查询」后才提交新条件
    await wrapper.find('.aqf-search').trigger('click')
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(3))
    expect(lastParams(fetchPage).keyword).toBe('B')
    expect(wrapper.findAll('.aqf-chip').map((c) => c.text())).toEqual(['B'])
  })

  it('keeps 0 as a valid query value, including required fields', async () => {
    const { wrapper, fetchPage } = mountListPage({
      props: {
        queryFields: [
          {
            key: 'status',
            label: '状态',
            type: 'select',
            required: true,
            defaultValue: 0,
            options: [{ label: '未结算', value: 0 }],
          },
        ],
      },
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalled())
    expect(lastParams(fetchPage).status).toBe(0)
    expect(wrapper.findAll('.aqf-chip').map((c) => c.text())).toEqual(['未结算'])
  })

  it('invalidates in-flight request when required condition is cleared', async () => {
    let resolveFirst!: (data: ListPageData<ListPageRow>) => void
    const fetchPage = vi.fn(
      () =>
        new Promise<ListPageData<ListPageRow>>((resolve) => {
          resolveFirst = resolve
        }),
    )
    const wrapper = mount(ListPage, {
      props: {
        fetchPage,
        columns: [{ key: 'id', label: 'ID' }],
        queryFields: [
          { key: 'keyword', label: '编号', required: true, defaultValue: 'A' },
        ],
      },
      global: globalStubs,
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1))
    // 移除已选条件使必填为空 -> 清空表格且令在途请求失效
    await wrapper.find('.aqf-remove').trigger('click')
    await wrapper.vm.$nextTick()
    expect((wrapper.vm as unknown as { tableData: unknown[] }).tableData).toEqual([])
    resolveFirst(page([{ id: 999 }], 1))
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    expect((wrapper.vm as unknown as { tableData: unknown[] }).tableData).toEqual([])
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('applies sort params when the query form is not rendered', async () => {
    const { wrapper, fetchPage } = mountListPage({
      props: { columns: [{ key: 'id', label: 'ID', sortable: true }] },
      useRealTable: true,
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalled())
    expect(wrapper.find('.g2-list-page__search').exists()).toBe(false)
    const table = wrapper.findComponent({ name: 'G2SortableTable' })
    const vm = table.vm as unknown as {
      handleTableSortChange: (value: { prop: string; order: string }) => void
    }
    vm.handleTableSortChange({ prop: 'id', order: 'descending' })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2))
    expect(lastParams(fetchPage).sorts).toBe('id,desc')
  })

  it('resets table sort state and request sorts together', async () => {
    const { wrapper, fetchPage } = mountListPage({
      props: {
        columns: [{ key: 'id', label: 'ID', sortable: true }],
        showBaseTimeFields: true,
      },
      useRealTable: true,
    })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalled())
    const table = wrapper.findComponent({ name: 'G2SortableTable' })
    const vm = table.vm as unknown as {
      handleTableSortChange: (value: { prop: string; order: string }) => void
      getSortParams: () => Record<string, string>
    }
    vm.handleTableSortChange({ prop: 'id', order: 'ascending' })
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2))
    expect(vm.getSortParams()).toEqual({ id: 'asc' })

    await wrapper.find('.aqf-reset').trigger('click')
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(3))
    expect(vm.getSortParams()).toEqual({})
    expect(lastParams(fetchPage).sorts).toBeUndefined()
  })

  it('shows loaded option label in selected chips', async () => {
    const { wrapper } = mountListPage({
      props: {
        queryFields: [
          {
            key: 'organId',
            label: '机构',
            type: 'select',
            defaultValue: 1,
            loadOptions: async () => [{ label: '总部', value: 1 }],
          },
        ],
      },
    })
    await wrapper.find('.aqf-options').trigger('click')
    await wrapper.find('.aqf-search').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('.aqf-chip').map((c) => c.text())).toEqual(['总部'])
  })

  it('handles loadOptions failure without unhandled rejection', async () => {
    vi.mocked(ElMessage.error).mockClear()
    const wrapper = mount(AdaptiveQueryField, {
      props: {
        field: {
          key: 'organId',
          label: '机构',
          type: 'select',
          loadOptions: async () => {
            throw new Error('load failed')
          },
        },
        model: {},
      },
      global: {
        stubs: {
          'el-form-item': { template: '<div><slot /></div>' },
          'el-select': {
            template:
              '<div><button class="open" @click="$emit(\'visible-change\', true)" /><slot /></div>',
          },
          'el-option': { template: '<div />' },
          'el-tree-select': { template: '<div />' },
          'el-date-picker': { template: '<div />' },
          'el-input': { template: '<div />' },
        },
      },
    })
    await wrapper.find('.open').trigger('click')
    await vi.waitFor(() => expect(ElMessage.error).toHaveBeenCalled())
    expect(wrapper.emitted('options-error')).toHaveLength(1)
  })

  it('shows the sort manager in the toolbar when no action column exists', () => {
    const { wrapper } = mountListPage({
      props: { columns: [{ key: 'id', label: 'ID' }] },
    })
    expect(wrapper.find('.g2-list-page__sort-manager').exists()).toBe(true)

    const { wrapper: withActions } = mountListPage({
      props: {
        columns: [
          { key: 'id', label: 'ID' },
          { key: 'actions', label: '操作', width: 180, actions: [] },
        ],
      },
    })
    expect(withActions.find('.g2-list-page__sort-manager').exists()).toBe(false)
  })
})
