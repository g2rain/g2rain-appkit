import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import { G2rainUi } from '@g2rain/ui'
import { G2rainPlatformUi } from '@g2rain/ui/platform'
import { createPermissionPlugin } from '@g2rain/platform/permission/vue'
import 'element-plus/dist/index.css'
import '@g2rain/theme/styles.css'
import '@g2rain/ui/style.css'
import App from './App.vue'
import './playground.css'

function demoElementStatus(code: string): 'VISIBLE' | 'ENABLED' | undefined {
  if (code === 'demo:bill:invoice') return 'VISIBLE'
  if (
    ['demo:bill:create', 'demo:bill:export', 'demo:bill:offset'].includes(code)
  ) {
    return 'ENABLED'
  }
  // demo:bill:audit 等未登记 → 隐藏
  return undefined
}

createApp(App)
  .use(ElementPlus)
  .use(G2rainUi, {
    translate: (_key, fallback) => fallback,
  })
  .use(G2rainPlatformUi, {
    // schema 路径（如 StatusSwitch / 列 actions 字段）用二态 isEnabled：
    // demo:bill:invoice 置灰，其余放行
    permission: {
      isEnabled: (code) => code !== 'demo:bill:invoice',
    },
    dataProviders: {
      organ: {
        loadOptions: async ({ key, value }) => [
          { organId: 1, organName: '总部' },
          { organId: 2, organName: '研发中心' },
        ].filter(item => value != null ? item.organId === value : !key || item.organName.includes(key)),
      },
      dict: {
        loadOptions: async () => [{ code: 'ACTIVE', name: '有效' }, { code: 'INACTIVE', name: '无效' }],
      },
    },
  })
  // v-permission 指令（插槽路径推荐）：三态——
  // ENABLED 可用 / VISIBLE 置灰 / 未登记（undefined）隐藏
  .use(
    createPermissionPlugin({
      provider: {
        hasPageElementPermission: (code) => demoElementStatus(code) !== undefined,
        getPageElementStatus: demoElementStatus,
        hasApiPermission: () => true,
      },
    }),
  )
  .mount('#app')
