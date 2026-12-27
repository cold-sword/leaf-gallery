export interface Env {
  /** Pages 自带的静态文件 */
  ASSETS: Fetcher
  /** V3 站点地址，默认 https://img.css.sd */
  LSKY_ORIGIN?: string
  /** 与源站 OpenResty 约定的密钥，配置后源站才会采信访客真实 IP */
  LEAF_PROXY_KEY?: string
}

export const originOf = (env: Env) => (env.LSKY_ORIGIN || 'https://img.css.sd').replace(/\/$/, '')

/** 把请求转发到 V3 站点。会话 Cookie 不带 Domain，经这里返回后自然归属当前域名 */
export async function proxy(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const headers = new Headers(request.headers)
  for (const k of ['host', 'cf-connecting-ip', 'cf-ray', 'cf-visitor', 'cf-ipcountry', 'cf-worker', 'x-forwarded-for',
    'x-forwarded-proto', 'x-real-ip', 'x-leaf-client-ip', 'x-leaf-key']) headers.delete(k)
  const ip = request.headers.get('cf-connecting-ip')
  if (env.LEAF_PROXY_KEY && ip) {
    headers.set('x-leaf-client-ip', ip)
    headers.set('x-leaf-key', env.LEAF_PROXY_KEY)
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const res = await fetch(originOf(env) + url.pathname + url.search, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  })
  const out = new Response(res.body, res)
  out.headers.delete('access-control-allow-origin')
  return out
}
