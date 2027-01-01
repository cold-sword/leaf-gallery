/**
 * 界面语言。中文原文就是 key，英文在 src/locales/en.ts。
 * t() 不是响应式的：语言在加载界面代码之前就定好，切换时刷新页面，因此模块顶层的常量也能用。
 */
export type Locale = 'zh-CN' | 'en'

const KEY = 'locale'
export let locale: Locale = 'zh-CN'
let dict: Record<string, string> = {}

/**
 * 英文写成“单数|复数”时，按第一个参数是否为 1 选择。
 * 同一个中文在不同地方要译成不同英文时，在末尾加 #说明 区分，显示时会去掉。
 */
export function t(text: string, params: Record<string, string | number> = {}): string {
  let s = dict[text] ?? text.replace(/#\w+$/, '')
  if (s.includes('|')) {
    const [one, many] = s.split('|')
    s = Number(Object.values(params)[0]) === 1 ? one : many
  }
  return s.replace(/\{(\w+)\}/g, (m, k) => String(params[k] ?? m))
}

const known = (v: unknown): Locale | null => (typeof v !== 'string' ? null : /^zh/i.test(v) ? 'zh-CN' : /^en/i.test(v) ? 'en' : null)
const stored = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export function remember(l: Locale) {
  try { localStorage.setItem(KEY, l) } catch { /* 无痕模式等场景忽略 */ }
}

/** 账号设置 → 上次的选择 → 浏览器语言 → 站点默认 */
export async function setupLocale(account: unknown, siteDefault: unknown) {
  const own = known(account)
  if (own) remember(own)
  locale = own ?? known(stored()) ?? navigator.languages.map(known).find((l) => l) ?? known(siteDefault) ?? 'zh-CN'
  if (locale === 'en') dict = (await import('@/locales/en')).default
  document.documentElement.lang = locale
}

/** 登录的账号用的是另一种语言，需要刷新页面 */
export const otherLocale = (account: unknown) => {
  const own = known(account)
  return !!own && own !== locale
}
