<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'
import { FolderHeart, Link, MapPin } from '@lucide/vue'
import { api, ApiError, call } from '@/api/client'
import PublicGallery from '@/components/PublicGallery.vue'
import { safeUrl, num } from '@/lib/format'
import { user } from '@/lib/session'
import Empty from '@/ui/Empty.vue'
import Segmented from '@/ui/Segmented.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ username: string }>()
const router = useRouter()
const path = computed(() => ({ username: props.username }))

const { data: profile, error } = useQuery({
  queryKey: computed(() => ['profile', props.username]),
  queryFn: () => call(api.GET('/public/users/{username}', { params: { path: path.value } }), true),
})
const links = computed(() => [
  ...(profile.value?.website ? [{ label: profile.value.website.replace(/^https?:\/\/|\/$/g, ''), url: profile.value.website }] : []),
  ...(profile.value?.social_links ?? []),
].flatMap((l) => { const url = safeUrl(l.url); return url ? [{ label: l.label, url }] : [] }))
const stats = computed(() => {
  const s = profile.value?.stats
  return s ? [{ n: s.photo_count, label: t('张图片', { n: s.photo_count }) }, { n: s.album_count, label: t('个相册', { n: s.album_count }) }, { n: s.like_count, label: t('个赞', { n: s.like_count }) }] : []
})

const TABS = [{ key: 'photos', label: t('图片') }, { key: 'albums', label: t('相册') }] as const
const tab = ref<(typeof TABS)[number]['key']>('photos')

const load = (cursor: string, signal: AbortSignal) => call(api.GET('/public/users/{username}/photos', { params: { path: path.value, query: { per_page: 60, ...(cursor ? { cursor } : {}) } }, signal }), true)
const detail = (key: string) => call(api.GET('/public/explore/photos/{key}', { params: { path: { key } } }), true)

const albums = useInfiniteQuery({
  queryKey: computed(() => ['profile', props.username, 'albums']),
  queryFn: ({ pageParam }) => call(api.GET('/public/users/{username}/albums', { params: { path: path.value, query: { ...(pageParam ? { cursor: pageParam } : {}) } } }), true),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
  enabled: () => tab.value === 'albums',
})
const albumList = computed(() => albums.data.value?.pages.flatMap((p) => p.data) ?? [])
const mine = computed(() => user.value?.username === props.username)
</script>

<template>
  <main v-if="profile" class="mx-auto min-h-[80vh] max-w-7xl px-4 pt-28 pb-28 sm:px-6">
    <header class="mb-8 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
      <img v-if="profile.avatar_url" :src="profile.avatar_url" alt="" class="size-20 shrink-0 rounded-full object-cover">
      <span v-else class="flex size-20 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-3xl font-semibold text-white dark:bg-leaf-400 dark:text-leaf-950">{{ (profile.name || profile.username).slice(0, 1).toUpperCase() }}</span>
      <div class="min-w-0 space-y-2">
        <h1 class="text-2xl font-bold tracking-tight break-words sm:text-3xl">{{ profile.name || profile.username }}</h1>
        <p v-if="profile.bio" class="max-w-2xl text-sm leading-relaxed break-words whitespace-pre-line text-mute dark:text-mute-dark">{{ profile.bio }}</p>
        <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-sm text-mute sm:justify-start dark:text-mute-dark">
          <span v-for="s in stats" :key="s.label"><b class="font-semibold text-ink tabular-nums dark:text-ink-dark">{{ num(s.n) }}</b> {{ s.label }}</span>
          <span v-if="profile.location" class="flex items-center gap-1"><MapPin class="size-4" />{{ profile.location }}</span>
          <a v-for="l in links" :key="l.url" :href="l.url" target="_blank" rel="noopener nofollow ugc" class="flex max-w-60 items-center gap-1 hover:text-leaf-700 dark:hover:text-leaf-300"><Link class="size-3.5 shrink-0" /><span class="truncate">{{ l.label }}</span></a>
        </div>
      </div>
    </header>
    <div class="mb-5 flex"><Segmented v-model="tab" :options="TABS" :label="t('内容')" /></div>

    <PublicGallery v-if="tab === 'photos'" :id="['user', username]" :load="load" :detail="detail" hide-author :empty-title="t('还没有公开的图片')"
                   :empty-text="mine ? t('打开自己的一张图片，在信息栏里打开“公开到广场”，它就会出现在这里。') : undefined" @tag="router.push({ path: '/explore', query: { tag: $event } })" />
    <template v-else>
      <Empty v-if="albums.error.value" :title="t('相册读取失败')" :text="albums.error.value.message" />
      <Empty v-else-if="!albums.isPending.value && !albumList.length" :title="t('还没有公开的相册')" />
      <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
        <li v-for="a in albumList" :key="a.key">
          <RouterLink :to="`/u/${encodeURIComponent(username)}/${a.key}`" class="leaf-card group block overflow-hidden">
            <div class="aspect-square overflow-hidden bg-leaf-100 dark:bg-leaf-900/40">
              <img v-if="a.cover?.thumbnail" :src="a.cover.thumbnail" alt="" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105">
              <span v-else class="flex size-full items-center justify-center text-leaf-600/40 dark:text-leaf-300/30"><FolderHeart class="size-10" /></span>
            </div>
            <div class="px-4 py-3"><div class="truncate font-medium">{{ a.name }}</div><div class="mt-0.5 text-xs text-mute dark:text-mute-dark">{{ t('{n} 张', { n: a.photo_count }) }}</div></div>
          </RouterLink>
        </li>
      </ul>
      <button v-if="albums.hasNextPage.value" type="button" class="leaf-btn leaf-btn-ghost fx-glass mx-auto mt-6 flex" :disabled="albums.isFetchingNextPage.value" @click="albums.fetchNextPage()">{{ t('加载更多') }}</button>
    </template>
  </main>
  <main v-else-if="error" class="min-h-[80vh] pt-28">
    <Empty v-if="error instanceof ApiError && error.status === 401" :title="t('登录后才能查看')" :text="t('这个站点的公开主页只对登录用户开放。')"><RouterLink :to="{ path: '/login', query: { redirect: $route.fullPath } }" class="leaf-btn leaf-btn-primary">{{ t('登录') }}</RouterLink></Empty>
    <Empty v-else :title="t('找不到这位作者')" :text="error.message"><RouterLink to="/" class="leaf-btn leaf-btn-primary">{{ t('回到首页') }}</RouterLink></Empty>
  </main>
  <main v-else class="min-h-[80vh]" />
</template>
