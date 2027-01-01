<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { api, call } from '@/api/client'
import { locale, t } from '@/lib/i18n'
import { consoleUrl, site, siteName, switchLocale } from '@/lib/session'
import { toast } from '@/lib/toast'
import { active } from '@/lib/uploader'

const footer = computed(() => site.value?.footer)
// 主站后台的自定义页面，勾选“在页脚显示”的才列出
const { data } = useQuery({ queryKey: ['pages'], queryFn: () => call(api.GET('/public/pages')), staleTime: 300_000 })
const pages = computed(() => (data.value?.data ?? []).filter((p) => p.show_in_footer)
  .map((p) => ({ title: p.title, url: consoleUrl(`/pages/${encodeURIComponent(p.slug)}`) }))
  .filter((p) => !footer.value?.links.some((l) => new URL(l.url, consoleUrl('/')).href === p.url)))

// 切换语言要刷新页面，会中断上传
function onLocale() {
  if (active.value) return toast.info(t('正在上传，完成后再切换语言'))
  switchLocale().catch(toast.error)
}
</script>

<template>
  <footer class="relative z-[1] border-t">
    <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:px-6 py-8 text-sm text-mute sm:flex-row dark:text-mute-dark">
      <span>{{ footer?.copyright || `© ${new Date().getFullYear()} ${siteName}` }}</span>
      <div class="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <a v-for="l in footer?.links" :key="l.url" :href="l.url" class="hover:text-leaf-700 dark:hover:text-leaf-300">{{ l.name }}</a>
        <a v-for="p in pages" :key="p.url" :href="p.url" class="hover:text-leaf-700 dark:hover:text-leaf-300">{{ p.title }}</a>
        <a v-if="footer?.icp_number" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" class="hover:text-leaf-700 dark:hover:text-leaf-300">{{ footer.icp_number }}</a>
        <button type="button" class="hover:text-leaf-700 dark:hover:text-leaf-300" :lang="locale === 'en' ? 'zh-CN' : 'en'" @click="onLocale">{{ locale === 'en' ? '中文' : 'English' }}</button>
      </div>
    </div>
  </footer>
</template>
