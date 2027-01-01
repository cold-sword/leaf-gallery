import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * 把站点名称和描述写进网页：搜索引擎和启动画面在脚本运行前就要用到。
 * 默认从 V3 站点读取，也可以用 SITE_NAME、SITE_DESCRIPTION 指定。
 */
function siteMeta(env: Record<string, string>): Plugin {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  return {
    name: 'site-meta',
    async transformIndexHtml(html) {
      let name = env.SITE_NAME
      if (!name && env.LSKY_ORIGIN) {
        try {
          const res = await fetch(`${env.LSKY_ORIGIN}/api/v3/bootstrap`, { signal: AbortSignal.timeout(10_000) })
          name = ((await res.json()) as { site?: { name?: string } }).site?.name ?? ''
        } catch (e) {
          console.warn(`读取站点名称失败，先用通用名称：${e}`)
        }
      }
      name ||= '图床'
      const description = env.SITE_DESCRIPTION || `${name}提供图片上传、外链分享和相册管理。拖拽或粘贴即可上传，自动生成 URL、Markdown、HTML 和 BBCode 链接。`
      return html.replaceAll('%SITE_NAME%', () => escape(name)).replaceAll('%SITE_DESCRIPTION%', () => escape(description))
    },
  }
}

/** 界面代码要等语言确定后才执行，但可以提前下载 */
function preloadApp(): Plugin {
  return {
    name: 'preload-app',
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const app = Object.values(bundle ?? {}).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/app.ts'))
        if (app?.type !== 'chunk') return
        return [app.fileName, ...app.imports].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f}` }, injectTo: 'head' as const }))
      },
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), ['LSKY_', 'SITE_'])
  if (env.LSKY_ORIGIN) env.LSKY_ORIGIN = env.LSKY_ORIGIN.trim().replace(/\/+$/, '')
  else if (command === 'serve') throw new Error('请先设置 LSKY_ORIGIN：复制 .env.example 为 .env，填上图床地址')
  else console.warn('没有设置 LSKY_ORIGIN：部署后接口无法使用，请在部署平台的环境变量里填写图床地址')
  return {
    plugins: [siteMeta(env), preloadApp(), vue(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      proxy: {
        '/api/v3': {
          target: env.LSKY_ORIGIN,
          changeOrigin: true,
          // 本地是 http，去掉 Secure 才能保存会话 Cookie
          configure: (proxy) => proxy.on('proxyRes', (res) => {
            const c = res.headers['set-cookie']
            if (c) res.headers['set-cookie'] = c.map((v) => v.replace(/;\s*secure/i, ''))
          }),
        },
      },
    },
  }
})
