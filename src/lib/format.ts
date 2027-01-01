import { toast } from './toast'
import { locale, t } from './i18n'

/** 与主站一致按 1000 进位 */
export function bytes(n: number, base = 1000): string {
  if (n < base) return `${Math.round(n)} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let i = -1
  do { n /= base; i++ } while (n >= base && i < u.length - 1)
  return `${n.toFixed(1).replace(/\.0$/, '')} ${u[i]}`
}
/** 上限可能按 1024 配置（32 MiB），也可能是整数（5000000），都显示成整的 MB */
export const limitBytes = (n: number) => bytes(n, n % 1048576 === 0 ? 1024 : 1000)

const dt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
export const dateTime = (s: string | null | undefined) => (s ? dt.format(new Date(s)) : '')

const ym = new Intl.DateTimeFormat(locale, { year: 'numeric', month: locale === 'en' ? 'short' : 'long', timeZone: 'UTC' })
/** m 形如 2026-12 */
export const monthLabel = (m: string) => ym.format(new Date(`${m}-01T00:00:00Z`))

export const num = (n: number) => n.toLocaleString(locale)

/** 用户填写的网址只接受 http(s)，避免 javascript: 之类的链接 */
export function safeUrl(s: string): string | null {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

export async function copy(text: string, done = t('已复制')) {
  try {
    await navigator.clipboard.writeText(text)
    toast.ok(done)
  } catch {
    toast.error(t('浏览器不允许自动复制，请手动选择文字复制'))
  }
}

export const LINK_FORMATS = [
  { key: 'url', label: t('链接') },
  { key: 'markdown', label: 'Markdown' },
  { key: 'html', label: 'HTML' },
  { key: 'bbcode', label: 'BBCode' },
] as const
export type LinkFormat = (typeof LINK_FORMATS)[number]['key']
