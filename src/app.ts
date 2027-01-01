import { createApp } from 'vue'
import { VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { setupGlass } from './lib/glass'
import { t } from './lib/i18n'
import { queryClient } from './lib/query'
import { errorText, toast } from './lib/toast'
import { router } from './router'

export async function start(failure: unknown) {
  createApp(App).use(VueQueryPlugin, { queryClient }).use(router).mount('#app')
  setupGlass()
  await router.isReady()
  window.__leafBootDone?.()
  if (failure) toast.error(t('站点信息读取失败：{reason}', { reason: errorText(failure) }))
}
