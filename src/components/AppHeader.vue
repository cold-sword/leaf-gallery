<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuSeparator, DropdownMenuTrigger } from 'reka-ui'
import { CloudUpload, Compass, ExternalLink, FolderHeart, Images, LogIn, LogOut, Moon, Share2, Sun, Trash2, UserRound } from '@lucide/vue'
import LeafMark from '@/leaf/LeafMark.vue'
import { canExplore, consoleUrl, logout, nav, siteName, user } from '@/lib/session'
import { isDark, toggleTheme } from '@/lib/theme'
import { active, drawerOpen, pickFiles, uploads } from '@/lib/uploader'
import { bytes } from '@/lib/format'
import { toast } from '@/lib/toast'

const route = useRoute()
const router = useRouter()

const links = computed(() => [
  ...(user.value ? [
    { to: '/photos', label: '图片', icon: Images },
    { to: '/albums', label: '相册', icon: FolderHeart },
    { to: '/shares', label: '分享', icon: Share2 },
  ] : []),
  ...(canExplore.value ? [{ to: '/explore', label: '广场', icon: Compass }] : []),
])

// 本站没有的功能沿用 V3 给出的导航，在主站打开
const local = new Set(['/', '/photos', '/albums', '/shares', '/explore', '/trash'])
const external = computed(() => {
  const n = nav.value
  if (!n) return []
  const items = n.items.filter((i) => !local.has(i.path))
  if (n.settings[0]) items.push({ ...n.settings[0], label: '设置' })
  if (n.admin[0]) items.push({ ...n.admin[0], label: '管理后台' })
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

function onUpload() {
  if (uploads.value.length) drawerOpen.value = true
  else pickFiles()
}
</script>

<template>
  <header class="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-5">
    <div class="mx-auto flex max-w-7xl items-center justify-between gap-2 [&>*]:pointer-events-auto">
      <RouterLink to="/" class="glass-capsule gap-2 pr-4 pl-3 font-semibold" :aria-label="`${siteName} 首页`">
        <LeafMark class="size-7!" :data-leaf-home="route.name === 'home' ? undefined : ''" />
        <span class="hidden sm:inline">{{ siteName }}</span>
      </RouterLink>

      <nav class="glass-capsule hidden px-1.5 md:inline-flex" aria-label="主导航">
        <RouterLink v-for="l in links" :key="l.to" :to="l.to" class="rounded-full px-4 py-1.5 text-sm font-medium transition-colors hover:bg-leaf-600/10 dark:hover:bg-leaf-300/15"
                    active-class="bg-leaf-600/15 text-leaf-800 dark:bg-leaf-300/20 dark:text-leaf-200">{{ l.label }}</RouterLink>
      </nav>

      <div class="flex items-center gap-2">
        <button type="button" class="glass-capsule w-[46px] justify-center" :aria-label="isDark ? '切换到浅色' : '切换到深色'" @click="toggleTheme">
          <Sun v-if="isDark" class="size-5" /><Moon v-else class="size-5" />
        </button>
        <button type="button" class="glass-capsule gap-2 px-3.5 text-sm font-medium" aria-label="上传图片" @click="onUpload">
          <CloudUpload class="size-5" />
          <span class="hidden sm:inline">上传</span>
          <span v-if="active" class="rounded-full bg-leaf-600 px-1.5 text-xs leading-5 text-white tabular-nums dark:bg-leaf-400 dark:text-leaf-950">{{ active }}</span>
        </button>

        <DropdownMenuRoot v-if="user" :modal="false">
          <DropdownMenuTrigger class="glass-capsule w-[46px] justify-center" aria-label="账号菜单">
            <img v-if="user.avatar_url" :src="user.avatar_url" alt="" class="size-8 rounded-full object-cover">
            <span v-else class="flex size-8 items-center justify-center rounded-full bg-leaf-600 text-sm font-semibold text-white dark:bg-leaf-400 dark:text-leaf-950">{{ (user.name || user.username).slice(0, 1).toUpperCase() }}</span>
          </DropdownMenuTrigger>
          <DropdownMenuPortal>
            <DropdownMenuContent align="end" :side-offset="10" class="leaf-pop anim-pop z-50 max-h-[75dvh] w-60 overflow-y-auto p-1.5">
              <div class="px-3 py-2.5">
                <div class="truncate font-semibold">{{ user.name || user.username }}</div>
                <div class="mt-0.5 text-xs text-mute dark:text-mute-dark">{{ user.used_images }} 张图片，共 {{ bytes(user.used_bytes) }}</div>
              </div>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem v-for="l in links" :key="l.to" class="menu-item md:hidden" @select="router.push(l.to)"><component :is="l.icon" class="size-4" />{{ l.label }}</DropdownMenuItem>
              <DropdownMenuItem v-if="canExplore" class="menu-item" @select="router.push(`/u/${encodeURIComponent(user.username)}`)"><UserRound class="size-4" />我的主页</DropdownMenuItem>
              <DropdownMenuItem class="menu-item" @select="router.push('/trash')"><Trash2 class="size-4" />最近删除</DropdownMenuItem>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem v-for="i in external" :key="i.path" as-child>
                <a :href="consoleUrl(i.path)" target="_blank" rel="noopener" class="menu-item"><span class="flex-1">{{ i.label }}</span><ExternalLink class="size-3.5 opacity-50" /></a>
              </DropdownMenuItem>
              <DropdownMenuSeparator class="my-1 border-t" />
              <DropdownMenuItem class="menu-item" @select="onLogout"><LogOut class="size-4" />退出登录</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenuPortal>
        </DropdownMenuRoot>
        <template v-else>
          <RouterLink v-if="canExplore" to="/explore" class="glass-capsule w-[46px] justify-center md:hidden" aria-label="广场"><Compass class="size-5" /></RouterLink>
          <RouterLink to="/login" class="glass-capsule gap-2 px-3.5 text-sm font-medium" aria-label="登录"><LogIn class="size-5" /><span class="hidden sm:inline">登录</span></RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>
