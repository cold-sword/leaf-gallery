<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuSeparator, DropdownMenuTrigger } from 'reka-ui'
import { CloudUpload, Compass, ExternalLink, FolderHeart, Images, Languages, LogIn, LogOut, Moon, Share2, Sparkles, Sun, Tags, Trash2, UserRound } from '@lucide/vue'
import LeafMark from '@/leaf/LeafMark.vue'
import { can, canExplore, consoleUrl, logout, nav, siteName, switchLocale, user } from '@/lib/session'
import { isDark, toggleTheme } from '@/lib/theme'
import { active, drawerOpen, pickFiles, uploads } from '@/lib/uploader'
import { bytes } from '@/lib/format'
import { toast } from '@/lib/toast'
import { locale, t } from '@/lib/i18n'

const route = useRoute()
const router = useRouter()

const links = computed(() => [
  ...(user.value ? [
    { to: '/photos', label: t('图片'), icon: Images },
    { to: '/albums', label: t('相册'), icon: FolderHeart },
    { to: '/shares', label: t('分享#nav'), icon: Share2 },
    ...(can('ai.chat') ? [{ to: '/assistant', label: t('助手'), icon: Sparkles }] : []),
  ] : []),
  ...(canExplore.value ? [{ to: '/explore', label: t('广场'), icon: Compass }] : []),
])

// 本站没有的功能沿用 V3 给出的导航，在主站打开
const local = new Set(['/', '/photos', '/albums', '/shares', '/explore', '/trash'])
const external = computed(() => {
  const n = nav.value
  if (!n) return []
  const items = n.items.filter((i) => !local.has(i.path) && !/^\/(ai|assistant)\b/.test(i.path))
  if (n.settings[0]) items.push({ ...n.settings[0], label: t('设置') })
  if (n.admin[0]) items.push({ ...n.admin[0], label: t('管理后台') })
  return items
})

async function onLogout() {
  try {
    await logout()
    await router.push('/')
  } catch (e) {
    toast.error(e)
  }
}

// 切换语言要刷新页面，会中断上传
function onLocale() {
  if (active.value) return toast.info(t('正在上传，完成后再切换语言'))
  switchLocale().catch(toast.error)
}

function onUpload() {
  if (uploads.value.length) drawerOpen.value = true
  else pickFiles()
}
</script>

<template>
  <header class="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-5">
    <div class="mx-auto flex max-w-7xl items-center justify-between gap-2 [&>*]:pointer-events-auto">
      <RouterLink to="/" class="glass-capsule gap-2 pr-4 pl-3 font-semibold" :aria-label="t('{siteName} 首页', { siteName })">
        <LeafMark class="size-7!" :data-leaf-home="route.name === 'home' ? undefined : ''" />
        <span class="hidden sm:inline">{{ siteName }}</span>
      </RouterLink>

      <nav class="glass-capsule hidden px-1.5 md:inline-flex" :aria-label="t('主导航')">
        <RouterLink v-for="l in links" :key="l.to" :to="l.to" class="rounded-full px-4 py-1.5 text-sm font-medium transition-colors hover:bg-leaf-600/10 dark:hover:bg-leaf-300/15"
                    active-class="bg-leaf-600/15 text-leaf-800 dark:bg-leaf-300/20 dark:text-leaf-200">{{ l.label }}</RouterLink>
      </nav>

      <div class="flex items-center gap-2">
        <button type="button" class="glass-capsule w-[46px] justify-center max-sm:hidden" :aria-label="locale === 'en' ? '切换到中文' : 'Switch to English'" :title="locale === 'en' ? '中文' : 'English'" @click="onLocale"><Languages class="size-5" /></button>
        <button type="button" class="glass-capsule w-[46px] justify-center" :aria-label="isDark ? t('切换到浅色') : t('切换到深色')" @click="toggleTheme">
          <Sun v-if="isDark" class="size-5" /><Moon v-else class="size-5" />
        </button>
        <button type="button" class="glass-capsule gap-2 px-3.5 text-sm font-medium" :aria-label="t('上传图片')" @click="onUpload">
          <CloudUpload class="size-5" />
          <span class="hidden sm:inline">{{ t('上传') }}</span>
          <span v-if="active" class="rounded-full bg-leaf-600 px-1.5 text-xs leading-5 text-white tabular-nums dark:bg-leaf-400 dark:text-leaf-950">{{ active }}</span>
        </button>

        <DropdownMenuRoot v-if="user" :modal="false">
          <DropdownMenuTrigger class="glass-capsule w-[46px] justify-center" :aria-label="t('账号菜单')">
            <img v-if="user.avatar_url" :src="user.avatar_url" alt="" class="size-8 rounded-full object-cover">
            <span v-else class="flex size-8 items-center justify-center rounded-full bg-leaf-600 text-sm font-semibold text-white dark:bg-leaf-400 dark:text-leaf-950">{{ (user.name || user.username).slice(0, 1).toUpperCase() }}</span>
          </DropdownMenuTrigger>
          <DropdownMenuPortal>
            <DropdownMenuContent align="end" :side-offset="10" class="leaf-pop anim-pop z-50 max-h-[75dvh] w-60 overflow-y-auto p-1.5">
              <div class="px-3 py-2.5">
                <div class="truncate font-semibold">{{ user.name || user.username }}</div>
                <div class="mt-0.5 text-xs text-mute dark:text-mute-dark">{{ t('{used_images} 张图片，共 {used_bytes}', { used_images: user.used_images, used_bytes: bytes(user.used_bytes) }) }}</div>
              </div>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem v-for="l in links" :key="l.to" class="menu-item md:hidden" @select="router.push(l.to)"><component :is="l.icon" class="size-4" />{{ l.label }}</DropdownMenuItem>
              <DropdownMenuItem v-if="canExplore" class="menu-item" @select="router.push(`/u/${encodeURIComponent(user.username)}`)"><UserRound class="size-4" />{{ t('我的主页') }}</DropdownMenuItem>
              <DropdownMenuItem v-if="can('ai.tags') || can('ai.filename')" class="menu-item" @select="router.push('/suggestions')"><Tags class="size-4" />{{ t('AI 建议') }}</DropdownMenuItem>
              <DropdownMenuItem class="menu-item" @select="router.push('/trash')"><Trash2 class="size-4" />{{ t('最近删除') }}</DropdownMenuItem>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem v-for="i in external" :key="i.path" as-child>
                <a :href="consoleUrl(i.path)" target="_blank" rel="noopener" class="menu-item"><span class="flex-1">{{ i.label }}</span><ExternalLink class="size-3.5 opacity-50" /></a>
              </DropdownMenuItem>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem class="menu-item sm:hidden" @select="onLocale"><Languages class="size-4" />{{ locale === 'en' ? '中文' : 'English' }}</DropdownMenuItem>
              <DropdownMenuItem class="menu-item" @select="onLogout"><LogOut class="size-4" />{{ t('退出登录') }}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenuPortal>
        </DropdownMenuRoot>
        <template v-else>
          <RouterLink v-if="canExplore" to="/explore" class="glass-capsule w-[46px] justify-center md:hidden" :aria-label="t('广场')"><Compass class="size-5" /></RouterLink>
          <RouterLink to="/login" class="glass-capsule gap-2 px-3.5 text-sm font-medium" :aria-label="t('登录')"><LogIn class="size-5" /><span class="hidden sm:inline">{{ t('登录') }}</span></RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>
