import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const upstream = process.env.LSKY_ORIGIN || 'https://img.css.sd'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    proxy: {
      '/api/v3': {
        target: upstream,
        changeOrigin: true,
        // 本地是 http，去掉 Secure 才能保存会话 Cookie
        configure: (proxy) => proxy.on('proxyRes', (res) => {
          const c = res.headers['set-cookie']
          if (c) res.headers['set-cookie'] = c.map((v) => v.replace(/;\s*secure/i, ''))
        }),
      },
    },
  },
})
