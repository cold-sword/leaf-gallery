import { createApp } from 'vue'
import { VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { setupGlass } from './lib/glass'
import { queryClient } from './lib/query'
import { refreshSession } from './lib/session'
import { errorText, toast } from './lib/toast'
import { router } from './router'
import './styles/main.css'

// 路由守卫要用登录状态，先读引导数据；失败也照常显示页面
let failure: unknown = null
try {
  await refreshSession()
} catch (e) {
  failure = e
}
createApp(App).use(VueQueryPlugin, { queryClient }).use(router).mount('#app')
setupGlass()
await router.isReady()
window.__leafBootDone?.()
if (failure) toast.error(`站点信息读取失败：${errorText(failure)}`)
