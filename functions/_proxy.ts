export interface Env {
  /** Pages 自带的静态文件 */
  ASSETS: Fetcher
  /** V3 站点地址，必填，如 https://img.example.com */
  LSKY_ORIGIN?: string
  /** 与源站 OpenResty 约定的密钥，配置后源站才会采信访客真实 IP */
  LEAF_PROXY_KEY?: string
}

export const originOf = (env: Env) => (env.LSKY_ORIGIN ?? '').trim().replace(/\/+$/, '')

/** 把请求转发到 V3 站点。会话 Cookie 不带 Domain，经这里返回后自然归属当前域名 */
export async function proxy(request: Request, env: Env): Promise<Response> {
  if (!originOf(env)) {
    return Response.json({ message: '还没有配置图床地址：请在 Cloudflare Pages 的环境变量里设置 LSKY_ORIGIN，然后重新部署。 The gallery address is missing: set LSKY_ORIGIN in the Cloudflare Pages environment variables and redeploy.' }, { status: 503 })
  }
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
