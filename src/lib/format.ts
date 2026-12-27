import { toast } from './toast'

/** 与主站一致按 1000 进位；上传上限按 1024 配置，显示时传 1024 */
export function bytes(n: number, base = 1000): string {
  if (n < base) return `${Math.round(n)} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let i = -1
  do { n /= base; i++ } while (n >= base && i < u.length - 1)
  return `${n.toFixed(1).replace(/\.0$/, '')} ${u[i]}`
}
const dt = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })
export const dateTime = (s: string | null | undefined) => (s ? dt.format(new Date(s)) : '')

export const monthLabel = (m: string) => `${m.slice(0, 4)}年${Number(m.slice(5))}月`

/** 用户填写的网址只接受 http(s)，避免 javascript: 之类的链接 */
export function safeUrl(s: string): string | null {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

export async function copy(text: string, done = '已复制') {
  try {
    await navigator.clipboard.writeText(text)
    toast.ok(done)
  } catch {
    toast.error('浏览器不允许自动复制，请手动选择文字复制')
  }
}

export const LINK_FORMATS = [
  { key: 'url', label: '链接' },
  { key: 'markdown', label: 'Markdown' },
  { key: 'html', label: 'HTML' },
  { key: 'bbcode', label: 'BBCode' },
] as const
export type LinkFormat = (typeof LINK_FORMATS)[number]['key']
