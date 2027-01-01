import { setupLocale } from './lib/i18n'
import { refreshSession, site, user } from './lib/session'
import './styles/main.css'

// 语言和路由守卫都要用引导数据，先读取；失败也照常显示页面
let failure: unknown = null
try {
  await refreshSession()
} catch (e) {
  failure = e
}
await setupLocale(user.value?.preferences.appearance.locale, site.value?.default_locale)
// 界面代码里有大量在加载时就翻译好的常量，必须等语言确定后再引入
const { start } = await import('./app')
await start(failure)
