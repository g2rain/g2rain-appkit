import { flushPromises, mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ListPage from '../src/list-page/ListPage.vue'
import type { ListPageColumn, ListPageQueryField } from '../src/list-page/types'

/** 使用真实 Element Plus 表格：排序状态与行序由 el-table 内部维护，打桩无法覆盖 */
const columns: ListPageColumn[] = [{ key: 'n', label: 'N', sortable: true }]
const queryFields: ListPageQueryField[] = [{ key: 'keyword', label: '关键字' }]

let wrapper: VueWrapper | undefined

async function mountRealListPage(fields: ListPageQueryField[] = []) {
  const fetchPage = vi.fn(async (_params: Record<string, unknown>) => ({
    records: [{ n: 3 }, { n: 1 }, { n: 2 }],
    total: 3,
  }))
  const mounted = mount(ListPage, {
    props: { fetchPage, columns, queryFields: fields },
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })
  wrapper = mounted
  await flushPromises()
  return { wrapper: mounted, fetchPage }
}

describe('ListPage 排序（真实 el-table）', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('无操作列时，工具栏排序按钮能打开多列排序弹窗', async () => {
    const { wrapper } = await mountRealListPage()
    expect(document.querySelector('.el-dialog')).toBeNull()

    await wrapper.find('.g2-list-page__sort-manager').trigger('click')
    await flushPromises()

    expect(document.querySelector('.el-dialog')).not.toBeNull()
  })

  it('点击列头只请求后端排序，不在本地重排当前页', async () => {
    const { wrapper, fetchPage } = await mountRealListPage()

    await wrapper.find('th.is-sortable').trigger('click')
    await flushPromises()

    expect(fetchPage.mock.lastCall?.[0].sorts).toBe('n,asc')
    expect(wrapper.findAll('tbody tr').map((row) => row.text())).toEqual(['3', '1', '2'])
  })

  it('重置后清除表头排序状态，再次点击从升序开始', async () => {
    const { wrapper, fetchPage } = await mountRealListPage(queryFields)
    const header = () => wrapper.find('th.is-sortable')

    await header().trigger('click')
    await flushPromises()
    expect(header().classes()).toContain('ascending')

    fetchPage.mockClear()
    wrapper.findComponent({ name: 'AdaptiveQueryForm' }).vm.$emit('reset')
    await flushPromises()

    expect(header().classes()).not.toContain('ascending')
    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(fetchPage.mock.lastCall?.[0].sorts).toBeUndefined()

    await header().trigger('click')
    await flushPromises()
    expect(fetchPage.mock.lastCall?.[0].sorts).toBe('n,asc')
  })
})
