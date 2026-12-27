import { originOf, type Env } from '../_proxy'

/** 聊天软件和搜索引擎抓取分享链接时补上标题和预览图；普通访客直接得到页面，不多计一次访问 */
const BOTS = /bot|crawler|spider|facebookexternalhit|whatsapp|telegram|discord|slack|twitter|preview|embed|skype/i

export const onRequestGet: PagesFunction<Env, 'slug'> = async ({ request, env, params }) => {
  const page = await env.ASSETS.fetch(new URL('/', request.url))
  if (!originOf(env) || !BOTS.test(request.headers.get('user-agent') || '')) return page
  const res = await fetch(`${originOf(env)}/api/v3/public/shares/${encodeURIComponent(String(params.slug))}?per_page=1`, {
    headers: { accept: 'application/json' },
  })
  // 不存在或设置了访问码的分享不透露任何内容
  if (!res.ok) return page
  const share = await res.json<{ title: string | null; author: string; photo_count: number; data: { thumbnail: string | null }[] }>()
  const title = share.title || `${share.author} 分享的图片`
  const desc = `共 ${share.photo_count} 张图片`
  const image = share.data[0]?.thumbnail
  return new HTMLRewriter()
    .on('title', { element: (e) => { e.setInnerContent(title) } })
    .on('meta[name="description"]', { element: (e) => { e.setAttribute('content', desc) } })
    .on('head', {
      element: (e) => {
        const tag = (p: string, c: string) => e.append(`<meta property="${p}" content="${c.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">`, { html: true })
        tag('og:title', title)
        tag('og:description', desc)
        if (image) { tag('og:image', image); tag('twitter:card', 'summary_large_image') }
      },
    })
    .transform(page)
}
