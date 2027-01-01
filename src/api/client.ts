import createClient from 'openapi-fetch'
import type { paths } from './schema'
import { locale, t } from '@/lib/i18n'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: string | null = null,
    readonly errors: Record<string, string[]> = {},
    readonly retryAfter = 0,
  ) {
    super(message)
  }
  /** 字段的第一条错误 */
  field(name: string) {
    return this.errors[name]?.[0]
  }
}

export function toApiError(status: number, body: unknown, retryAfter: string | null = null): ApiError {
  const b = (body && typeof body === 'object' ? body : {}) as { message?: string; code?: string; errors?: Record<string, string[] | string> }
  const errors = Object.fromEntries(Object.entries(b.errors ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v : [String(v)]]))
  const fallback = status === 0 ? t('网络连接失败，请检查网络后重试') : status >= 500 ? t('服务暂时不可用，请稍后重试') : t('请求失败（{status}）', { status })
  return new ApiError(status, b.message || fallback, b.code ?? null, errors, Number(retryAfter) || 0)
}

/** 会话写请求的 CSRF 令牌。同源请求本来就能通过，带上它可兼容不发送 Sec-Fetch-Site 的旧浏览器 */
export function csrfHeader(): Record<string, string> {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/)
  return m ? { 'X-XSRF-TOKEN': decodeURIComponent(m[1]) } : {}
}

export const api = createClient<paths>({
  baseUrl: '/api/v3',
  fetch: async (req) => {
    try {
      return await fetch(req)
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      throw toApiError(0, null)
    }
  },
})

const onUnauthorized = new Set<() => void>()
export const whenUnauthorized = (fn: () => void) => onUnauthorized.add(fn)

api.use({
  onRequest({ request }) {
    request.headers.set('Accept-Language', locale)
    if (request.method !== 'GET') for (const [k, v] of Object.entries(csrfHeader())) request.headers.set(k, v)
    return request
  },
})

/** 取出响应数据，失败时抛出 ApiError。quiet401：401 有其他含义（如分享访问码），不当作登录过期 */
export async function call<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>, quiet401 = false): Promise<T> {
  const { data, error, response } = await p
  if (response.ok) return data as T
  if (response.status === 401 && !quiet401) onUnauthorized.forEach((fn) => fn())
  throw toApiError(response.status, error, response.headers.get('Retry-After'))
}

/** 读取 SSE 响应，逐条给出事件 */
export async function* stream(path: string, body: unknown, signal: AbortSignal): AsyncGenerator<{ event: string; data: Record<string, unknown> }> {
  let res: Response
  try {
    res = await fetch(`/api/v3${path}`, {
      method: 'POST',
      signal,
      headers: { Accept: 'text/event-stream, application/json', 'Accept-Language': locale, 'Content-Type': 'application/json', ...csrfHeader() },
      body: JSON.stringify(body),
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw toApiError(0, null)
  }
  if (!res.ok || !res.body) {
    if (res.status === 401) onUnauthorized.forEach((fn) => fn())
    throw toApiError(res.status, await res.json().catch(() => null), res.headers.get('Retry-After'))
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    buffer = (buffer + (value ?? '')).replace(/\r\n/g, '\n')
    for (let end; (end = buffer.indexOf('\n\n')) >= 0; buffer = buffer.slice(end + 2)) {
      let event = 'message'
      const data: string[] = []
      for (const line of buffer.slice(0, end).split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
      }
      if (data.length) yield { event, data: JSON.parse(data.join('\n')) }
    }
    if (done) return
  }
}
