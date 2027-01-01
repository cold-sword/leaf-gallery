import { ref } from 'vue'
import { ApiError } from '@/api/client'
import { t } from './i18n'

export interface Toast { id: number; kind: 'ok' | 'error' | 'info'; text: string }
export const toasts = ref<Toast[]>([])
let seq = 0

function push(kind: Toast['kind'], text: string, ms: number) {
  const id = ++seq
  toasts.value = [...toasts.value.slice(-3), { id, kind, text }]
  setTimeout(() => dismiss(id), ms)
}
export const dismiss = (id: number) => { toasts.value = toasts.value.filter((t) => t.id !== id) }
export const toast = {
  ok: (t: string) => push('ok', t, 2600),
  info: (t: string) => push('info', t, 3500),
  error: (e: unknown) => push('error', errorText(e), 5000),
}

export function errorText(e: unknown): string {
  if (typeof e === 'string') return e
  if (e instanceof ApiError) {
    if (e.status === 429 && e.retryAfter) return t('操作太频繁，请 {retryAfter} 秒后再试', { retryAfter: e.retryAfter })
    return Object.values(e.errors)[0]?.[0] || e.message
  }
  console.error(e)
  return t('出错了，请重试')
}
